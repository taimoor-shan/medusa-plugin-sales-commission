import {
  AdjustmentRow,
  buildReport,
  EntryRow,
  PayoutRow,
  statementLines,
  summarize,
} from "../report"

const entry = (overrides: Partial<EntryRow>): EntryRow => ({
  id: "ce_x",
  sales_rep_id: "srep_peter",
  type: "direct",
  order_id: "order_x",
  order_display_id: 1000,
  customer_id: "cus_1",
  source_sales_rep_id: null,
  client_name: "Green Office Kft.",
  currency_code: "eur",
  base_amount: 100,
  rate: 10,
  amount: 10,
  earned_at: new Date("2026-11-05T10:00:00Z"),
  period: "2026-11",
  voided_at: null,
  void_period: null,
  void_reason: null,
  ...overrides,
})

const paidInNov = entry({
  id: "ce_1",
  order_id: "order_1",
  order_display_id: 1001,
  base_amount: 180,
  amount: 18,
  earned_at: new Date("2026-11-03T09:00:00Z"),
})
const voidedSameMonth = entry({
  id: "ce_2",
  order_id: "order_2",
  earned_at: new Date("2026-11-04T09:00:00Z"),
  voided_at: new Date("2026-11-20T09:00:00Z"),
  void_period: "2026-11",
  void_reason: "order_canceled",
})
const paidInOctVoidedInNov = entry({
  id: "ce_3",
  order_id: "order_3",
  order_display_id: 1003,
  earned_at: new Date("2026-10-15T09:00:00Z"),
  period: "2026-10",
  voided_at: new Date("2026-11-10T09:00:00Z"),
  void_period: "2026-11",
  void_reason: "order_refunded",
})
const adjustment: AdjustmentRow = {
  id: "cadj_1",
  sales_rep_id: "srep_peter",
  currency_code: "eur",
  amount: -5,
  period: "2026-11",
  reason: "Partial return on #1001",
  order_id: "order_1",
  created_at: new Date("2026-11-25T09:00:00Z"),
}
const payout: PayoutRow = {
  id: "cpay_1",
  sales_rep_id: "srep_peter",
  currency_code: "eur",
  amount: 2,
  period: "2026-11",
  paid_at: new Date("2026-12-02T00:00:00Z"),
  reference: "Bank transfer 2026-12-02",
}

const novemberLines = () =>
  statementLines({
    period: "2026-11",
    entries: [paidInNov, voidedSameMonth, paidInOctVoidedInNov],
    adjustments: [adjustment],
    payouts: [payout],
  })

describe("statementLines", () => {
  it("lists the month's entries, reversals, adjustments and payouts by date", () => {
    expect(
      novemberLines().map((l) => [l.kind, l.source_id, l.base_amount, l.amount])
    ).toEqual([
      ["direct", "ce_1", 180, 18],
      ["reversal", "ce_3", -100, -10],
      ["adjustment", "cadj_1", null, -5],
      ["payout", "cpay_1", null, 2],
    ])
  })

  it("drops an entry voided in the month it was earned", () => {
    expect(novemberLines().map((l) => l.source_id)).not.toContain("ce_2")
  })

  it("leaves the earlier month unchanged when an entry is voided later", () => {
    const october = statementLines({
      period: "2026-10",
      entries: [paidInNov, voidedSameMonth, paidInOctVoidedInNov],
      adjustments: [adjustment],
      payouts: [payout],
    })

    expect(october.map((l) => [l.kind, l.source_id, l.amount])).toEqual([
      ["direct", "ce_3", 10],
    ])
  })

  it("carries the client and, for Level 2, the rep whose client it was", () => {
    const lines = statementLines({
      period: "2026-11",
      entries: [
        paidInNov,
        entry({ id: "l2", type: "level2", source_sales_rep_id: "srep_peter", customer_id: "cus_9" }),
      ],
      adjustments: [adjustment],
      payouts: [payout],
    })

    expect(
      lines.map((l) => [l.kind, l.customer_id, l.source_sales_rep_id])
    ).toEqual([
      ["direct", "cus_1", null],
      ["level2", "cus_9", "srep_peter"],
      ["adjustment", null, null],
      ["payout", null, null],
    ])
  })

  it("carries what a reversal undoes and why", () => {
    const reversal = novemberLines().find((l) => l.kind === "reversal")!

    expect([reversal.entry_type, reversal.note, reversal.order_display_id])
      .toEqual(["direct", "order_refunded", 1003])
  })
})

describe("summarize", () => {
  it("nets reversals and adjustments into the month's totals", () => {
    expect(summarize(novemberLines())).toEqual([
      {
        currency_code: "eur",
        turnover: 80,
        level2_turnover: 0,
        direct: 8,
        level2: 0,
        adjustments: -5,
        total: 3,
        paid: 2,
        status: "partial",
      },
    ])
  })

  it("keeps currencies apart and reports Level 2 separately", () => {
    const lines = statementLines({
      period: "2026-11",
      entries: [
        entry({ id: "a", base_amount: 1000, amount: 100 }),
        entry({ id: "b", type: "level2", base_amount: 2000, rate: 5, amount: 100 }),
        entry({ id: "c", currency_code: "huf", base_amount: 50000, amount: 5000 }),
      ],
      adjustments: [],
      payouts: [],
    })

    expect(
      summarize(lines).map((s) => [
        s.currency_code, s.turnover, s.level2_turnover, s.direct, s.level2, s.total, s.status,
      ])
    ).toEqual([
      ["eur", 1000, 2000, 100, 100, 200, "unpaid"],
      ["huf", 50000, 0, 5000, 0, 5000, "unpaid"],
    ])
  })

  it.each([
    [10, 10, "paid"],
    [10, 12, "paid"],
    [10, 4, "partial"],
    [10, 0, "unpaid"],
    [0, 0, "none"],
    [-3, 0, "none"],
  ])("total %p with %p paid is %s", (total, paid, status) => {
    const lines = statementLines({
      period: "2026-11",
      entries: [],
      adjustments: [{ ...adjustment, amount: total }],
      payouts: paid ? [{ ...payout, amount: paid }] : [],
    })

    expect(summarize(lines)[0].status).toBe(status)
  })

  it("rounds sums to the currency's precision", () => {
    const lines = statementLines({
      period: "2026-11",
      entries: [
        entry({ id: "a", amount: 0.1 }),
        entry({ id: "b", amount: 0.2 }),
      ],
      adjustments: [],
      payouts: [],
    })

    expect(summarize(lines)[0].direct).toBe(0.3)
  })
})

describe("buildReport", () => {
  it("gives one row per rep and currency with activity, ordered by rep name", () => {
    const rows = buildReport({
      period: "2026-11",
      reps: [
        { id: "srep_peter", name: "Peter Nagy", email: "peter@example.com" },
        { id: "srep_anna", name: "Anna Kiss", email: "anna@example.com" },
        { id: "srep_idle", name: "Idle Rep", email: "idle@example.com" },
      ],
      entries: [
        entry({ id: "p1", amount: 18, base_amount: 180 }),
        entry({ id: "a1", sales_rep_id: "srep_anna", currency_code: "huf", base_amount: 10000, amount: 1500 }),
        entry({ id: "a2", sales_rep_id: "srep_anna", base_amount: 50, amount: 5 }),
      ],
      adjustments: [],
      payouts: [{ ...payout, amount: 18 }],
    })

    expect(
      rows.map((r) => [r.sales_rep_name, r.currency_code, r.total, r.paid, r.status])
    ).toEqual([
      ["Anna Kiss", "eur", 5, 0, "unpaid"],
      ["Anna Kiss", "huf", 1500, 0, "unpaid"],
      ["Peter Nagy", "eur", 18, 18, "paid"],
    ])
  })
})
