import { currencyBalances, lineStatus, paidInYear } from "../balance"
import { AdjustmentRow, allLines, EntryRow, PayoutRow, StatementLine } from "../report"

const entry = (overrides: Partial<EntryRow>): EntryRow => ({
  id: "e",
  sales_rep_id: "srep_1",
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
  sales_rep_id: "srep_1",
  currency_code: "eur",
  amount: 100,
  period: "2026-10",
  paid_at: new Date("2026-10-15T10:00:00Z"),
  reference: null,
  ...overrides,
})

const adjustment = (overrides: Partial<AdjustmentRow>): AdjustmentRow => ({
  id: "a",
  sales_rep_id: "srep_1",
  currency_code: "eur",
  amount: 10,
  period: "2026-09",
  reason: "Correction",
  order_id: null,
  created_at: new Date("2026-09-20T10:00:00Z"),
  ...overrides,
})

const balances = (
  history: { entries?: EntryRow[]; adjustments?: AdjustmentRow[]; payouts?: PayoutRow[] },
  approvedThrough: string | null
) =>
  currencyBalances({
    lines: allLines({ entries: [], adjustments: [], payouts: [], ...history }),
    approvedThrough,
  })

describe("currencyBalances", () => {
  it("makes approved earnings payable and keeps the open month apart", () => {
    const [eur] = balances(
      {
        entries: [
          entry({ id: "sep", amount: 1000 }),
          entry({ id: "oct", period: "2026-10", earned_at: new Date("2026-10-05T10:00:00Z"), amount: 500 }),
        ],
      },
      "2026-09"
    )

    expect(eur).toMatchObject({
      earned: 1500,
      paid: 0,
      balance: 1500,
      approved_earned: 1000,
      open_earned: 500,
      payable: 1000,
      to_recover: 0,
    })
  })

  it("leaves what is still owed when a payment is short", () => {
    const [eur] = balances(
      { entries: [entry({ amount: 1000 })], payouts: [payout({ amount: 800 })] },
      "2026-09"
    )

    expect([eur.payable, eur.to_recover, eur.balance]).toEqual([200, 0, 200])
  })

  it("shows a payment above what is payable as an advance to recover", () => {
    const [eur] = balances(
      { entries: [entry({ amount: 1000 })], payouts: [payout({ amount: 1200 })] },
      "2026-09"
    )

    expect([eur.payable, eur.to_recover, eur.balance]).toEqual([0, 200, -200])
  })

  it("recovers the advance from the next month once it is approved", () => {
    const history = {
      entries: [
        entry({ id: "sep", amount: 1000 }),
        entry({ id: "oct", period: "2026-10", earned_at: new Date("2026-10-05T10:00:00Z"), amount: 500 }),
      ],
      payouts: [payout({ amount: 1200 })],
    }

    expect(balances(history, "2026-09")[0]).toMatchObject({ payable: 0, to_recover: 200 })
    expect(balances(history, "2026-10")[0]).toMatchObject({ payable: 300, to_recover: 0 })
  })

  it("nets a refund after payout against the next month's earnings", () => {
    const history = {
      entries: [
        entry({
          id: "sep",
          amount: 400,
          voided_at: new Date("2026-10-12T10:00:00Z"),
          void_period: "2026-10",
          void_reason: "order_refunded",
        }),
        entry({ id: "oct", period: "2026-10", earned_at: new Date("2026-10-20T10:00:00Z"), amount: 100 }),
        entry({ id: "nov", period: "2026-11", earned_at: new Date("2026-11-05T10:00:00Z"), amount: 500 }),
      ],
      payouts: [payout({ amount: 400, period: "2026-09", paid_at: new Date("2026-09-30T10:00:00Z") })],
    }

    expect(balances(history, "2026-10")[0]).toMatchObject({ payable: 0, to_recover: 300 })
    expect(balances(history, "2026-11")[0]).toMatchObject({ payable: 200, to_recover: 0 })
  })

  it("applies an adjustment like earnings", () => {
    const [eur] = balances(
      { entries: [entry({ amount: 100 })], adjustments: [adjustment({ amount: -30 })] },
      "2026-09"
    )

    expect(eur.payable).toBe(70)
  })

  it("pays nothing before any month is approved", () => {
    const [eur] = balances({ entries: [entry({ amount: 1000 })] }, null)

    expect([eur.payable, eur.open_earned, eur.balance]).toEqual([0, 1000, 1000])
  })

  it("keeps each currency apart", () => {
    const result = balances(
      {
        entries: [
          entry({ id: "a", amount: 100 }),
          entry({ id: "b", currency_code: "huf", amount: 40000 }),
        ],
        payouts: [payout({ currency_code: "huf", amount: 15000 })],
      },
      "2026-09"
    )

    expect(result.map((b) => [b.currency_code, b.payable])).toEqual([
      ["eur", 100],
      ["huf", 25000],
    ])
  })

  it("rounds to the currency's precision", () => {
    const [eur] = balances(
      { entries: [entry({ id: "a", amount: 0.1 }), entry({ id: "b", amount: 0.2 })] },
      "2026-09"
    )

    expect(eur.payable).toBe(0.3)
  })
})

describe("lineStatus", () => {
  const line = (overrides: Partial<StatementLine>) =>
    ({ kind: "direct", period: "2026-09", ...overrides }) as StatementLine

  it.each([
    [{ kind: "direct", period: "2026-09" }, "2026-09", "payable"],
    [{ kind: "level2", period: "2026-10" }, "2026-09", "earned"],
    [{ kind: "direct", period: "2026-10" }, null, "earned"],
    [{ kind: "reversal" }, "2026-09", "reversed"],
    [{ kind: "adjustment" }, "2026-09", "adjustment"],
    [{ kind: "payout" }, "2026-09", "paid"],
  ])("%j with approval through %p is %s", (overrides, approved, status) => {
    expect(lineStatus(line(overrides as Partial<StatementLine>), approved as string | null)).toBe(status)
  })
})

describe("paidInYear", () => {
  it("adds up the year's payouts per currency", () => {
    const lines = allLines({
      entries: [],
      adjustments: [],
      payouts: [
        payout({ id: "a", amount: 100, period: "2026-02" }),
        payout({ id: "b", amount: 50, period: "2026-10" }),
        payout({ id: "c", amount: 999, period: "2025-12" }),
        payout({ id: "d", amount: 7000, currency_code: "huf", period: "2026-03" }),
      ],
    })

    expect(paidInYear(lines, "2026")).toEqual({ eur: 150, huf: 7000 })
  })
})
