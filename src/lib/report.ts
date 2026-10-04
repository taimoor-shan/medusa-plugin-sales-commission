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
  currency_code: string
  base_amount: BigNumberInput
  rate: BigNumberInput
  amount: BigNumberInput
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
  currency_code: string
  order_id: string | null
  order_display_id: number | null
  customer_id: string | null
  source_sales_rep_id: string | null
  client_name: string | null
  base_amount: number | null
  rate: number | null
  amount: number
  /** Void reason, adjustment reason or payout reference */
  note: string | null
}

export type PaymentStatus = "paid" | "partial" | "unpaid" | "none"

export type CurrencySummary = {
  currency_code: string
  turnover: number
  level2_turnover: number
  direct: number
  level2: number
  adjustments: number
  total: number
  paid: number
  status: PaymentStatus
}

export type ReportRow = CurrencySummary & {
  sales_rep_id: string
  sales_rep_name: string
  sales_rep_email: string
}

const num = (value: BigNumberInput) => MathBN.convert(value).toNumber()

const entryLine = (entry: EntryRow, sign: 1 | -1): StatementLine => ({
  kind: sign === 1 ? entry.type : "reversal",
  entry_type: sign === 1 ? null : entry.type,
  source_id: entry.id,
  sales_rep_id: entry.sales_rep_id,
  date: new Date(sign === 1 ? entry.earned_at : entry.voided_at!),
  currency_code: entry.currency_code,
  order_id: entry.order_id,
  order_display_id: entry.order_display_id,
  customer_id: entry.customer_id,
  source_sales_rep_id: entry.source_sales_rep_id,
  client_name: entry.client_name,
  base_amount: sign * num(entry.base_amount),
  rate: num(entry.rate),
  amount: sign * num(entry.amount),
  note: sign === 1 ? null : entry.void_reason,
})

/**
 * Everything that moves a month's balance. An entry voided in the month it
 * was earned disappears; one voided later stays in its own month and shows up
 * as a negative reversal in the month of the void, so past months never change.
 */
export const statementLines = ({
  period,
  entries,
  adjustments,
  payouts,
}: {
  period: string
  entries: EntryRow[]
  adjustments: AdjustmentRow[]
  payouts: PayoutRow[]
}): StatementLine[] => {
  const lines: StatementLine[] = []

  for (const entry of entries) {
    if (entry.period === period && entry.void_period !== period) {
      lines.push(entryLine(entry, 1))
    } else if (entry.void_period === period && entry.period !== period) {
      lines.push(entryLine(entry, -1))
    }
  }

  for (const adjustment of adjustments) {
    if (adjustment.period === period) {
      lines.push({
        kind: "adjustment",
        entry_type: null,
        source_id: adjustment.id,
        sales_rep_id: adjustment.sales_rep_id,
        date: new Date(adjustment.created_at),
        currency_code: adjustment.currency_code,
        order_id: adjustment.order_id,
        order_display_id: null,
        customer_id: null,
        source_sales_rep_id: null,
        client_name: null,
        base_amount: null,
        rate: null,
        amount: num(adjustment.amount),
        note: adjustment.reason,
      })
    }
  }

  for (const payout of payouts) {
    if (payout.period === period) {
      lines.push({
        kind: "payout",
        entry_type: null,
        source_id: payout.id,
        sales_rep_id: payout.sales_rep_id,
        date: new Date(payout.paid_at),
        currency_code: payout.currency_code,
        order_id: null,
        order_display_id: null,
        customer_id: null,
        source_sales_rep_id: null,
        client_name: null,
        base_amount: null,
        rate: null,
        amount: num(payout.amount),
        note: payout.reference,
      })
    }
  }

  return lines.sort((a, b) => a.date.getTime() - b.date.getTime())
}

const paymentStatus = (total: number, paid: number): PaymentStatus => {
  if (total <= 0) {
    return "none"
  }
  if (paid >= total) {
    return "paid"
  }
  return paid > 0 ? "partial" : "unpaid"
}

/** Month totals per currency; no conversion between currencies. */
export const summarize = (lines: StatementLine[]): CurrencySummary[] => {
  const byCurrency = new Map<string, StatementLine[]>()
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
        status: paymentStatus(total, paid),
      }
    })
}

/** One row per rep and currency with activity in the month. */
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
  const lines = statementLines({ period, entries, adjustments, payouts })

  return [...reps]
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((rep) =>
      summarize(lines.filter((line) => line.sales_rep_id === rep.id)).map(
        (summary) => ({
          sales_rep_id: rep.id,
          sales_rep_name: rep.name,
          sales_rep_email: rep.email,
          ...summary,
        })
      )
    )
}
