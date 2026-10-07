import { BigNumberInput } from "@medusajs/framework/types"
import { MathBN } from "@medusajs/framework/utils"
import { roundMoney } from "./money"

export type EntryRow = {
  id: string
  sales_rep_id: string
  type: "direct" | "level2"
  order_id: string
  order_display_id: number
  customer_id: string
  /** For a Level 2 entry: the rep whose client's order earned it */
  source_sales_rep_id: string | null
  client_name: string
  /** The order's currency; `base_amount`, `rate` and `amount` are in it */
  currency_code: string
  base_amount: BigNumberInput
  rate: BigNumberInput
  amount: BigNumberInput
  /** The currency the rep is paid in. Missing means the order's currency */
  settlement_currency_code?: string | null
  /** `amount` in the settlement currency, at the rate stored when it was earned */
  settlement_amount?: BigNumberInput | null
  /** Settlement currency per unit of the order's currency; null without conversion */
  fx_rate?: BigNumberInput | null
  earned_at: Date | string
  period: string
  voided_at: Date | string | null
  void_period: string | null
  void_reason: string | null
}

export type AdjustmentRow = {
  id: string
  sales_rep_id: string
  currency_code: string
  amount: BigNumberInput
  period: string
  reason: string
  order_id: string | null
  created_at: Date | string
}

export type PayoutRow = {
  id: string
  sales_rep_id: string
  currency_code: string
  amount: BigNumberInput
  period: string
  paid_at: Date | string
  reference: string | null
}

export type StatementLine = {
  kind: "direct" | "level2" | "reversal" | "adjustment" | "payout"
  /** For a reversal: the kind of entry it undoes */
  entry_type: "direct" | "level2" | null
  source_id: string
  sales_rep_id: string
  date: Date
  /** The month the line belongs to */
  period: string
  /** The currency of the rep's balance: `base_amount` and `amount` are in it */
  currency_code: string
  order_id: string | null
  order_display_id: number | null
  customer_id: string | null
  source_sales_rep_id: string | null
  client_name: string | null
  base_amount: number | null
  rate: number | null
  amount: number
  /** What the order itself was in, before conversion; null for adjustments and payouts */
  order_currency_code: string | null
  order_base_amount: number | null
  order_amount: number | null
  /** Settlement currency per unit of the order's currency; null without conversion */
  fx_rate: number | null
  /** Void reason, adjustment reason or payout reference */
  note: string | null
}

export type PaymentStatus = "paid" | "partial" | "unpaid" | "overpaid" | "none"

export type CurrencySummary = {
  currency_code: string
  turnover: number
  level2_turnover: number
  direct: number
  level2: number
  adjustments: number
  /** What the month earned: direct + Level 2 + adjustments (reversals included) */
  total: number
  /** Payouts made in the month */
  paid: number
  /** What was owed at the start of the month: earned and not yet paid */
  opening: number
  /** What is owed at the end of the month: opening + total - paid */
  closing: number
  status: PaymentStatus
}

export type ReportRow = CurrencySummary & {
  sales_rep_id: string
  sales_rep_name: string
  sales_rep_email: string
}

const num = (value: BigNumberInput) => MathBN.convert(value).toNumber()

const KIND_ORDER: Record<StatementLine["kind"], number> = {
  direct: 0,
  level2: 1,
  reversal: 2,
  adjustment: 3,
  payout: 4,
}

const entryLine = (entry: EntryRow, sign: 1 | -1): StatementLine => {
  const settlementCurrency = entry.settlement_currency_code ?? entry.currency_code
  const rate =
    settlementCurrency !== entry.currency_code && entry.fx_rate != null
      ? num(entry.fx_rate)
      : null
  const amount =
    entry.settlement_amount != null
      ? num(entry.settlement_amount)
      : num(entry.amount)
  const base = rate
    ? roundMoney(MathBN.mult(entry.base_amount, rate), settlementCurrency)
    : num(entry.base_amount)
  const period = sign === 1 ? entry.period : entry.void_period!

  return {
    kind: sign === 1 ? entry.type : "reversal",
    entry_type: sign === 1 ? null : entry.type,
    source_id: entry.id,
    sales_rep_id: entry.sales_rep_id,
    date: new Date(sign === 1 ? entry.earned_at : entry.voided_at!),
    period,
    currency_code: settlementCurrency,
    order_id: entry.order_id,
    order_display_id: entry.order_display_id,
    customer_id: entry.customer_id,
    source_sales_rep_id: entry.source_sales_rep_id,
    client_name: entry.client_name,
    base_amount: sign * base,
    rate: num(entry.rate),
    amount: sign * amount,
    order_currency_code: entry.currency_code,
    order_base_amount: sign * num(entry.base_amount),
    order_amount: sign * num(entry.amount),
    fx_rate: rate,
    note: sign === 1 ? null : entry.void_reason,
  }
}

/**
 * Everything that moves a rep's balance, month after month, oldest first. An
 * entry voided in the month it was earned disappears; one voided later stays
 * in its own month and shows up as a negative reversal in the month of the
 * void, so past months never change.
 */
export const allLines = ({
  entries,
  adjustments,
  payouts,
}: {
  entries: EntryRow[]
  adjustments: AdjustmentRow[]
  payouts: PayoutRow[]
}): StatementLine[] => {
  const lines: StatementLine[] = []

  for (const entry of entries) {
    if (entry.void_period && entry.void_period === entry.period) {
      continue
    }
    lines.push(entryLine(entry, 1))
    if (entry.void_period) {
      lines.push(entryLine(entry, -1))
    }
  }

  for (const adjustment of adjustments) {
    lines.push({
      kind: "adjustment",
      entry_type: null,
      source_id: adjustment.id,
      sales_rep_id: adjustment.sales_rep_id,
      date: new Date(adjustment.created_at),
      period: adjustment.period,
      currency_code: adjustment.currency_code,
      order_id: adjustment.order_id,
      order_display_id: null,
      customer_id: null,
      source_sales_rep_id: null,
      client_name: null,
      base_amount: null,
      rate: null,
      amount: num(adjustment.amount),
      order_currency_code: null,
      order_base_amount: null,
      order_amount: null,
      fx_rate: null,
      note: adjustment.reason,
    })
  }

  for (const payout of payouts) {
    lines.push({
      kind: "payout",
      entry_type: null,
      source_id: payout.id,
      sales_rep_id: payout.sales_rep_id,
      date: new Date(payout.paid_at),
      period: payout.period,
      currency_code: payout.currency_code,
      order_id: null,
      order_display_id: null,
      customer_id: null,
      source_sales_rep_id: null,
      client_name: null,
      base_amount: null,
      rate: null,
      amount: num(payout.amount),
      order_currency_code: null,
      order_base_amount: null,
      order_amount: null,
      fx_rate: null,
      note: payout.reference,
    })
  }

  return lines.sort(
    (a, b) =>
      a.date.getTime() - b.date.getTime() || KIND_ORDER[a.kind] - KIND_ORDER[b.kind]
  )
}

/** One month's lines, oldest first. */
export const statementLines = ({
  period,
  ...history
}: {
  period: string
  entries: EntryRow[]
  adjustments: AdjustmentRow[]
  payouts: PayoutRow[]
}): StatementLine[] =>
  allLines(history).filter((line) => line.period === period)

/** What a line does to the balance: earnings add, payouts subtract. */
export const balanceEffect = (line: StatementLine): number =>
  line.kind === "payout" ? -line.amount : line.amount

const paymentStatus = ({
  total,
  paid,
  opening,
  closing,
}: Pick<CurrencySummary, "total" | "paid" | "opening" | "closing">): PaymentStatus => {
  if (total === 0 && paid === 0 && opening === 0) {
    return "none"
  }
  if (closing > 0) {
    return paid > 0 ? "partial" : "unpaid"
  }
  return closing < 0 ? "overpaid" : "paid"
}

/**
 * A month's totals per currency, with no conversion between currencies.
 * `opening` is what each currency owed at the start of the month.
 */
export const summarize = (
  lines: StatementLine[],
  opening: Record<string, number> = {}
): CurrencySummary[] => {
  const byCurrency = new Map<string, StatementLine[]>()
  for (const [currency, amount] of Object.entries(opening)) {
    if (amount !== 0) {
      byCurrency.set(currency, [])
    }
  }
  for (const line of lines) {
    byCurrency.set(line.currency_code, [
      ...(byCurrency.get(line.currency_code) ?? []),
      line,
    ])
  }

  return [...byCurrency.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, currencyLines]) => {
      const sum = (pick: (line: StatementLine) => number | null) =>
        roundMoney(
          MathBN.sum(0, ...currencyLines.map((line) => pick(line) ?? 0)),
          currency
        )
      const isEntryOf = (line: StatementLine, type: "direct" | "level2") =>
        line.kind === type ||
        (line.kind === "reversal" && line.entry_type === type)

      const direct = sum((l) => (isEntryOf(l, "direct") ? l.amount : 0))
      const level2 = sum((l) => (isEntryOf(l, "level2") ? l.amount : 0))
      const adjustments = sum((l) => (l.kind === "adjustment" ? l.amount : 0))
      const total = roundMoney(MathBN.sum(direct, level2, adjustments), currency)
      const paid = sum((l) => (l.kind === "payout" ? l.amount : 0))
      const opened = roundMoney(opening[currency] ?? 0, currency)
      const closing = roundMoney(
        MathBN.sub(MathBN.sum(opened, total), paid),
        currency
      )

      return {
        currency_code: currency,
        turnover: sum((l) => (isEntryOf(l, "direct") ? l.base_amount : 0)),
        level2_turnover: sum((l) =>
          isEntryOf(l, "level2") ? l.base_amount : 0
        ),
        direct,
        level2,
        adjustments,
        total,
        paid,
        opening: opened,
        closing,
        status: paymentStatus({ total, paid, opening: opened, closing }),
      }
    })
}

/**
 * One month's totals per currency out of a rep's whole history: the month's
 * own lines, and what the months before it left owing.
 */
export const monthSummary = (
  lines: StatementLine[],
  period: string
): CurrencySummary[] => {
  const opening: Record<string, number> = {}
  const inMonth: StatementLine[] = []

  for (const line of lines) {
    if (line.period < period) {
      opening[line.currency_code] = roundMoney(
        MathBN.sum(opening[line.currency_code] ?? 0, balanceEffect(line)),
        line.currency_code
      )
    } else if (line.period === period) {
      inMonth.push(line)
    }
  }

  return summarize(inMonth, opening)
}

/** One row per rep and currency with activity or a balance in the month. */
export const buildReport = ({
  period,
  reps,
  entries,
  adjustments,
  payouts,
}: {
  period: string
  reps: { id: string; name: string; email: string }[]
  entries: EntryRow[]
  adjustments: AdjustmentRow[]
  payouts: PayoutRow[]
}): ReportRow[] => {
  const ofRep = <T extends { sales_rep_id: string }>(rows: T[], id: string) =>
    rows.filter((row) => row.sales_rep_id === id)

  return [...reps]
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((rep) => {
      const lines = allLines({
        entries: ofRep(entries, rep.id),
        adjustments: ofRep(adjustments, rep.id),
        payouts: ofRep(payouts, rep.id),
      })

      return monthSummary(lines, period)
        .filter((summary) => summary.status !== "none")
        .map((summary) => ({
          sales_rep_id: rep.id,
          sales_rep_name: rep.name,
          sales_rep_email: rep.email,
          ...summary,
        }))
    })
}
