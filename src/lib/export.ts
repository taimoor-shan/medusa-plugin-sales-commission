import { toCsv } from "./csv"
import { toLocalDate } from "./period"
import { CurrencySummary, ReportRow, StatementLine } from "./report"

const KIND_LABELS: Record<StatementLine["kind"], string> = {
  direct: "Direct",
  level2: "Level 2",
  reversal: "Reversal",
  adjustment: "Adjustment",
  payout: "Payout",
}

const SUMMARY_HEADER = [
  "Currency",
  "Turnover",
  "Level 2 turnover",
  "Direct commission",
  "Level 2 commission",
  "Adjustments",
  "Earned this month",
  "Paid this month",
  "Owed at start",
  "Owed at end",
  "Status",
]

const summaryCells = (summary: CurrencySummary) => [
  summary.currency_code.toUpperCase(),
  summary.turnover,
  summary.level2_turnover,
  summary.direct,
  summary.level2,
  summary.adjustments,
  summary.total,
  summary.paid,
  summary.opening,
  summary.closing,
  summary.status,
]

/**
 * A rep's month: one row per line with the running balance, then the
 * per-currency totals. Commission earned in another currency than the rep's
 * payout currency shows what the order paid, the exchange rate, and the
 * amount in the payout currency.
 */
export const statementCsv = ({
  lines,
  totals,
  timezone,
}: {
  lines: (StatementLine & { balance?: number })[]
  totals: CurrencySummary[]
  timezone: string
}): string =>
  toCsv(
    [
      "Date",
      "Type",
      "Order",
      "Client",
      "Net value",
      "Order currency",
      "Rate %",
      "Commission in order currency",
      "Exchange rate",
      "Payout currency",
      "Amount",
      "Balance",
      "Note",
    ],
    [
      ...lines.map((line) => [
        toLocalDate(line.date, timezone),
        KIND_LABELS[line.kind],
        line.order_display_id ? `#${line.order_display_id}` : null,
        line.client_name,
        line.order_base_amount,
        line.order_currency_code?.toUpperCase() ?? null,
        line.rate,
        line.order_amount,
        line.fx_rate,
        line.currency_code.toUpperCase(),
        line.amount,
        line.balance ?? null,
        line.note,
      ]),
      [],
      SUMMARY_HEADER,
      ...totals.map(summaryCells),
    ]
  )

/** All reps' totals for a month, one row per rep and currency. */
export const reportCsv = ({
  period,
  rows,
}: {
  period: string
  rows: ReportRow[]
}): string =>
  toCsv(
    ["Period", "Sales rep", "Email", ...SUMMARY_HEADER],
    rows.map((row) => [
      period,
      row.sales_rep_name,
      row.sales_rep_email,
      ...summaryCells(row),
    ])
  )
