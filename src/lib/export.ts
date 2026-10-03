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
  "Total",
  "Paid",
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
  summary.status,
]

/** A rep's month: one row per line, then the per-currency totals. */
export const statementCsv = ({
  lines,
  totals,
  timezone,
}: {
  lines: StatementLine[]
  totals: CurrencySummary[]
  timezone: string
}): string =>
  toCsv(
    [
      "Date",
      "Type",
      "Order",
      "Client",
      "Currency",
      "Net value",
      "Rate %",
      "Commission",
      "Note",
    ],
    [
      ...lines.map((line) => [
        toLocalDate(line.date, timezone),
        KIND_LABELS[line.kind],
        line.order_display_id ? `#${line.order_display_id}` : null,
        line.client_name,
        line.currency_code.toUpperCase(),
        line.base_amount,
        line.rate,
        line.amount,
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
