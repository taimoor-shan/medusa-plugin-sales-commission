import {
  AssignmentRow,
  computeCommissionEntries,
  netProductValue,
  OrderSnapshot,
  ReferralRow,
} from "../commission"

const TZ = "Europe/Budapest"

// 2 x 100 EUR, 20 EUR discount, 27% VAT on the discounted 180 = 48.60
const order: OrderSnapshot = {
  id: "order_1",
  display_id: 1001,
  created_at: new Date("2026-10-10T10:00:00Z"),
  currency_code: "eur",
  customer_id: "cus_1",
  client_name: "Green Office Kft.",
  item_total: 228.6,
  item_tax_total: 48.6,
}

const peterForClient: AssignmentRow = {
  id: "ca_1",
  sales_rep_id: "srep_peter",
  customer_id: "cus_1",
  commission_rate: 10,
  starts_at: new Date("2026-10-01T00:00:00Z"),
  ends_at: null,
}

const johnReferredPeter: ReferralRow = {
  id: "rr_1",
  referrer_sales_rep_id: "srep_john",
  referred_sales_rep_id: "srep_peter",
  level2_rate: 5,
  starts_at: new Date("2026-09-01T00:00:00Z"),
  ends_at: null,
}

// 23:30 UTC on 31 Oct is already 1 Nov in Budapest
const earnedAt = new Date("2026-10-31T23:30:00Z")

const compute = (
  overrides: Partial<Parameters<typeof computeCommissionEntries>[0]> = {}
) =>
  computeCommissionEntries({
    order,
    assignments: [peterForClient],
    referrals: [johnReferredPeter],
    earnedAt,
    timezone: TZ,
    paymentId: "pay_1",
    ...overrides,
  })

describe("netProductValue", () => {
  it("is the items' total without VAT, after discounts", () => {
    expect(netProductValue(order)).toBe(180)
  })

  it("rounds to the currency's precision", () => {
    expect(
      netProductValue({
        ...order,
        currency_code: "huf",
        item_total: 12700.4,
        item_tax_total: 2700.09,
      })
    ).toBe(10000)
  })
})

describe("computeCommissionEntries", () => {
  it("credits the assigned rep with the snapshot rate, in the payment month", () => {
    const [direct] = compute()

    expect(direct).toEqual({
      sales_rep_id: "srep_peter",
      type: "direct",
      order_id: "order_1",
      order_display_id: 1001,
      order_created_at: new Date("2026-10-10T10:00:00Z"),
      customer_id: "cus_1",
      client_name: "Green Office Kft.",
      source_sales_rep_id: null,
      client_assignment_id: "ca_1",
      rep_referral_id: null,
      currency_code: "eur",
      base_amount: 180,
      rate: 10,
      amount: 18,
      payment_id: "pay_1",
      earned_at: earnedAt,
      period: "2026-11",
    })
  })

  it("adds a Level 2 entry for the referrer on the same net value", () => {
    const entries = compute()

    expect(entries).toHaveLength(2)
    expect(entries[1]).toEqual({
      sales_rep_id: "srep_john",
      type: "level2",
      order_id: "order_1",
      order_display_id: 1001,
      order_created_at: new Date("2026-10-10T10:00:00Z"),
      customer_id: "cus_1",
      client_name: "Green Office Kft.",
      source_sales_rep_id: "srep_peter",
      client_assignment_id: "ca_1",
      rep_referral_id: "rr_1",
      currency_code: "eur",
      base_amount: 180,
      rate: 5,
      amount: 9,
      payment_id: "pay_1",
      earned_at: earnedAt,
      period: "2026-11",
    })
  })

  it("matches the proposal's worked example", () => {
    const clientA = compute({
      order: { ...order, item_total: 12700, item_tax_total: 2700 },
      assignments: [{ ...peterForClient, commission_rate: 15 }],
      referrals: [],
    })
    const petersClients = compute({
      order: { ...order, item_total: 25400, item_tax_total: 5400 },
    })

    expect(clientA.map((e) => e.amount)).toEqual([1500])
    expect(petersClients.map((e) => [e.type, e.base_amount, e.amount])).toEqual([
      ["direct", 20000, 2000],
      ["level2", 20000, 1000],
    ])
  })

  it("ignores orders from customers without an assignment", () => {
    expect(compute({ assignments: [] })).toEqual([])
    expect(
      compute({ assignments: [{ ...peterForClient, customer_id: "cus_other" }] })
    ).toEqual([])
  })

  it("ignores orders placed before the assignment started", () => {
    expect(
      compute({
        assignments: [
          { ...peterForClient, starts_at: new Date("2026-10-10T10:00:01Z") },
        ],
      })
    ).toEqual([])
  })

  it("counts an order placed at the exact assignment start", () => {
    expect(
      compute({
        assignments: [{ ...peterForClient, starts_at: order.created_at }],
      })
    ).toHaveLength(2)
  })

  it("ignores orders placed at or after the assignment ended", () => {
    expect(
      compute({
        assignments: [{ ...peterForClient, ends_at: order.created_at }],
      })
    ).toEqual([])
  })

  it("credits the rep and rate in effect when the order was placed, not when it was paid", () => {
    const before: AssignmentRow = {
      id: "ca_old",
      sales_rep_id: "srep_anna",
      customer_id: "cus_1",
      commission_rate: 15,
      starts_at: new Date("2026-09-01T00:00:00Z"),
      ends_at: new Date("2026-10-12T00:00:00Z"),
    }
    const after: AssignmentRow = {
      id: "ca_new",
      sales_rep_id: "srep_peter",
      customer_id: "cus_1",
      commission_rate: 12,
      starts_at: new Date("2026-10-12T00:00:00Z"),
      ends_at: null,
    }

    const [direct] = compute({ assignments: [after, before], referrals: [] })

    expect([direct.sales_rep_id, direct.client_assignment_id, direct.rate, direct.amount])
      .toEqual(["srep_anna", "ca_old", 15, 27])
  })

  it("skips Level 2 when the referral started after the order was placed", () => {
    const entries = compute({
      referrals: [
        { ...johnReferredPeter, starts_at: new Date("2026-10-11T00:00:00Z") },
      ],
    })

    expect(entries.map((e) => e.type)).toEqual(["direct"])
  })

  it("skips Level 2 when the referral belongs to another rep", () => {
    const entries = compute({
      referrals: [{ ...johnReferredPeter, referred_sales_rep_id: "srep_anna" }],
    })

    expect(entries.map((e) => e.type)).toEqual(["direct"])
  })

  it("stops Level 2 for orders placed at or after the referral's expiry", () => {
    const expiring = {
      ...johnReferredPeter,
      expires_at: new Date("2026-10-10T10:00:00Z"),
    }

    const atExpiry = compute({ referrals: [expiring] })
    const beforeExpiry = compute({
      referrals: [{ ...expiring, expires_at: new Date("2026-10-10T10:00:01Z") }],
    })

    expect(atExpiry.map((e) => e.type)).toEqual(["direct"])
    expect(beforeExpiry.map((e) => e.type)).toEqual(["direct", "level2"])
  })

  it("pays Level 2 on an order placed before the expiry even when it is paid after", () => {
    const entries = compute({
      referrals: [
        { ...johnReferredPeter, expires_at: new Date("2026-10-20T00:00:00Z") },
      ],
      earnedAt: new Date("2026-11-15T09:00:00Z"),
    })

    expect(entries.map((e) => e.type)).toEqual(["direct", "level2"])
  })

  it("ends a referral at whichever comes first: ending it or its expiry", () => {
    const endedFirst = compute({
      referrals: [
        {
          ...johnReferredPeter,
          ends_at: new Date("2026-10-05T00:00:00Z"),
          expires_at: new Date("2027-10-01T00:00:00Z"),
        },
      ],
    })
    const expiredFirst = compute({
      referrals: [
        {
          ...johnReferredPeter,
          ends_at: new Date("2027-01-01T00:00:00Z"),
          expires_at: new Date("2026-10-05T00:00:00Z"),
        },
      ],
    })

    expect(endedFirst.map((e) => e.type)).toEqual(["direct"])
    expect(expiredFirst.map((e) => e.type)).toEqual(["direct"])
  })

  it("keeps paying Level 2 when the referral has no expiry", () => {
    const entries = compute({
      referrals: [{ ...johnReferredPeter, expires_at: null }],
    })

    expect(entries.map((e) => e.type)).toEqual(["direct", "level2"])
  })

  it("creates nothing when the net value is zero", () => {
    expect(
      compute({ order: { ...order, item_total: 0, item_tax_total: 0 } })
    ).toEqual([])
  })
})
