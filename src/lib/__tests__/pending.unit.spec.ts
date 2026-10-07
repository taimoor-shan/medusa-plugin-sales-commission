import { AssignmentRow, OrderSnapshot, ReferralRow } from "../commission"
import { pendingLines, pendingTotals } from "../pending"

const order = (overrides: Partial<OrderSnapshot> = {}): OrderSnapshot => ({
  id: "order_1",
  display_id: 1001,
  created_at: "2026-10-05T09:00:00Z",
  currency_code: "eur",
  customer_id: "cus_1",
  client_name: "Green Office Kft.",
  item_total: 228.6,
  item_tax_total: 48.6,
  ...overrides,
})

const assignment: AssignmentRow = {
  id: "sca_1",
  sales_rep_id: "srep_peter",
  customer_id: "cus_1",
  commission_rate: 10,
  starts_at: "2026-01-01T00:00:00Z",
  ends_at: null,
}
const referral: ReferralRow = {
  id: "srr_1",
  referrer_sales_rep_id: "srep_john",
  referred_sales_rep_id: "srep_peter",
  level2_rate: 5,
  starts_at: "2026-01-01T00:00:00Z",
  ends_at: null,
}

const compute = (overrides: Partial<Parameters<typeof pendingLines>[0]> = {}) =>
  pendingLines({
    orders: [order()],
    assignments: [assignment],
    referrals: [referral],
    payoutCurrencies: new Map(),
    eurRate: null,
    now: new Date("2026-10-07T10:00:00Z"),
    timezone: "Europe/Budapest",
    ...overrides,
  })

describe("pendingLines", () => {
  it("works out what an unpaid order would earn, for the rep and the referrer", () => {
    expect(compute().map((l) => [l.sales_rep_id, l.type, l.base_amount, l.rate, l.amount])).toEqual([
      ["srep_peter", "direct", 180, 10, 18],
      ["srep_john", "level2", 180, 5, 9],
    ])
  })

  it("earns nothing for an order whose customer had no rep when it was placed", () => {
    expect(compute({ assignments: [{ ...assignment, starts_at: "2026-10-06T00:00:00Z" }] })).toEqual([])
  })

  it("earns nothing for an order with nothing left after discounts and VAT", () => {
    expect(compute({ orders: [order({ item_total: 48.6 })] })).toEqual([])
  })

  it("keeps the order's currency for a rep without a payout currency", () => {
    const [direct] = compute({ eurRate: 400 })

    expect([direct.settlement_currency_code, direct.settlement_amount, direct.fx_rate]).toEqual([
      "eur", 18, null,
    ])
  })

  it("shows a rep's expected commission in their payout currency at the latest rate", () => {
    const [direct, level2] = compute({
      payoutCurrencies: new Map([["srep_peter", "huf"]]),
      eurRate: 400,
    })

    expect([direct.settlement_currency_code, direct.settlement_amount, direct.settlement_base_amount, direct.fx_rate]).toEqual([
      "huf", 7200, 72000, 400,
    ])
    expect([level2.settlement_currency_code, level2.settlement_amount]).toEqual(["eur", 9])
  })

  it("shows the order's currency when no rate is known yet", () => {
    const [direct] = compute({ payoutCurrencies: new Map([["srep_peter", "huf"]]), eurRate: null })

    expect([direct.settlement_currency_code, direct.settlement_amount]).toEqual(["eur", 18])
  })

  it("handles several orders", () => {
    const lines = compute({
      orders: [order(), order({ id: "order_2", display_id: 1002, customer_id: "cus_1" })],
    })

    expect(lines.filter((l) => l.type === "direct").map((l) => l.order_display_id)).toEqual([1001, 1002])
  })
})

describe("pendingTotals", () => {
  it("adds up the expected amounts per currency and counts the orders", () => {
    const lines = compute({
      orders: [order(), order({ id: "order_2", display_id: 1002 })],
      payoutCurrencies: new Map([["srep_peter", "huf"]]),
      eurRate: 400,
    }).filter((l) => l.sales_rep_id === "srep_peter")

    expect(pendingTotals(lines)).toEqual([{ currency_code: "huf", amount: 14400, orders: 2 }])
  })

  it("is empty without lines", () => {
    expect(pendingTotals([])).toEqual([])
  })
})
