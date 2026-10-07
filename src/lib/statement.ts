import { balanceEffect, CurrencySummary, monthSummary, StatementLine } from "./report"
import { MathBN } from "@medusajs/framework/utils"
import { LineStatus, lineStatus } from "./balance"
import { roundMoney } from "./money"

export type StatementEntryLine = StatementLine & {
  /** What the rep is owed in this currency after this line */
  balance: number
  status: LineStatus
}

export type Statement = {
  period: string
  /** Whether the month's statement has been approved, so its earnings are payable */
  approved: boolean
  approved_through: string | null
  lines: StatementEntryLine[]
  totals: CurrencySummary[]
}

/**
 * One month out of a rep's whole history: its lines with the running balance
 * (what the rep is owed, carried from earlier months) and the totals with
 * opening and closing balance.
 */
export const buildStatement = ({
  lines,
  period,
  approvedThrough,
}: {
  /** The rep's lines for every month, oldest first */
  lines: StatementLine[]
  period: string
  approvedThrough: string | null
}): Statement => {
  const running = new Map<string, number>()
  const inMonth: StatementEntryLine[] = []

  for (const line of lines) {
    const next = roundMoney(
      MathBN.sum(running.get(line.currency_code) ?? 0, balanceEffect(line)),
      line.currency_code
    )
    running.set(line.currency_code, next)

    if (line.period === period) {
      inMonth.push({
        ...line,
        balance: next,
        status: lineStatus(line, approvedThrough),
      })
    }
  }

  return {
    period,
    approved: approvedThrough !== null && period <= approvedThrough,
    approved_through: approvedThrough,
    lines: inMonth,
    totals: monthSummary(lines, period),
  }
}
