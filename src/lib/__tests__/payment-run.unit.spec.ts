import { paymentRunRows } from "../payment-run"
import { allLines, EntryRow, PayoutRow } from "../report"

const entry = (overrides: Partial<EntryRow>): EntryRow => ({
  id: "e",
  sales_rep_id: "srep_anna",
  type: "direct",
  order_id: "o",
  order_display_id: 1,
  customer_id: "cus_1",
  source_sales_rep_id: null,
  client_name: "Client",
  currency_code: "eur",
  base_amount: 1000,
  rate: 10,
  amount: 100,
  earned_at: new Date("2026-09-10T10:00:00Z"),
  period: "2026-09",
  voided_at: null,
  void_period: null,
  void_reason: null,
  ...overrides,
})

const payout = (overrides: Partial<PayoutRow>): PayoutRow => ({
  id: "p",
  sales_rep_id: "srep_anna",
  currency_code: "eur",
  amount: 100,
  period: "2026-10",
  paid_at: new Date("2026-10-15T10:00:00Z"),
  reference: null,
  ...overrides,
})

const reps = [
  { id: "srep_peter", name: "Peter Nagy", email: "peter@example.com" },
  { id: "srep_anna", name: "Anna Kiss", email: "anna@example.com" },
  { id: "srep_zsolt", name: "Zsolt Kiss", email: "zsolt@example.com" },
]

const rows = (
  history: { entries?: EntryRow[]; payouts?: PayoutRow[] },
  approvedThrough: string | null,
  minimums?: Record<string, number>
) =>
  paymentRunRows({
    reps,
    lines: allLines({ entries: [], adjustments: [], payouts: [], ...history }),
    approvedThrough,
    minimums,
  })

describe("paymentRunRows", () => {
  it("lists reps with something payable, by name, one row per currency", () => {
    const result = rows(
      {
        entries: [
          entry({ id: "a1", amount: 300 }),
          entry({ id: "a2", currency_code: "huf", amount: 50000 }),
          entry({ id: "p1", sales_rep_id: "srep_peter", amount: 120 }),
        ],
      },
      "2026-09"
    )

    expect(result.map((r) => [r.sales_rep_name, r.currency_code, r.payable])).toEqual([
      ["Anna Kiss", "eur", 300],
      ["Anna Kiss", "huf", 50000],
      ["Peter Nagy", "eur", 120],
    ])
  })

  it("leaves out reps with nothing payable or to recover", () => {
    const result = rows(
      {
        entries: [entry({ id: "a1", amount: 100 })],
        payouts: [payout({ amount: 100 })],
      },
      "2026-09"
    )

    expect(result).toEqual([])
  })

  it("lists a rep who was paid ahead so the advance is visible", () => {
    const [row] = rows(
      { entries: [entry({ amount: 100 })], payouts: [payout({ amount: 160 })] },
      "2026-09"
    )

    expect([row.payable, row.to_recover]).toEqual([0, 60])
  })

  it("flags a payable amount below the minimum", () => {
    const result = rows(
      { entries: [entry({ amount: 38 }), entry({ id: "z", sales_rep_id: "srep_zsolt", amount: 90 })] },
      "2026-09",
      { eur: 50 }
    )

    expect(result.map((r) => [r.sales_rep_name, r.below_minimum])).toEqual([
      ["Anna Kiss", true],
      ["Zsolt Kiss", false],
    ])
  })

  it("separates what is left over from earlier months", () => {
    const [row] = rows(
      {
        entries: [
          entry({ id: "aug", period: "2026-08", earned_at: new Date("2026-08-10T10:00:00Z"), amount: 70 }),
          entry({ id: "sep", amount: 240 }),
        ],
      },
      "2026-09"
    )

    expect([row.payable, row.brought_forward]).toEqual([310, 70])
  })

  it("shows what is earned in months not yet approved without making it payable", () => {
    const [row] = rows(
      {
        entries: [
          entry({ id: "sep", amount: 100 }),
          entry({ id: "oct", period: "2026-10", earned_at: new Date("2026-10-05T10:00:00Z"), amount: 40 }),
        ],
      },
      "2026-09"
    )

    expect([row.payable, row.open_earned]).toEqual([100, 40])
  })

  it("has nothing payable until a month is approved", () => {
    expect(rows({ entries: [entry({ amount: 100 })] }, null)).toEqual([])
  })
})
