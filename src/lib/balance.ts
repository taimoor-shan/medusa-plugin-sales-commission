import { MathBN } from "@medusajs/framework/utils"
import { roundMoney } from "./money"
import { StatementLine } from "./report"

export type CurrencyBalance = {
  currency_code: string
  /** Everything earned, reversals and adjustments included */
  earned: number
  /** Everything paid out */
  paid: number
  /** earned - paid; negative when the rep has been paid ahead */
  balance: number
  /** Earned in months the owner has approved */
  approved_earned: number
  /** Earned after the last approved month, so not payable yet */
  open_earned: number
  /** What the owner can pay now: approved earnings not yet paid out */
  payable: number
  /** What the rep was paid beyond approved earnings: an advance or a clawback */
  to_recover: number
}

export type LineStatus =
  | "pending"
  | "earned"
  | "payable"
  | "reversed"
  | "adjustment"
  | "paid"

const isEarning = (line: StatementLine) => line.kind !== "payout"

const isApproved = (period: string, approvedThrough: string | null) =>
  approvedThrough !== null && period <= approvedThrough

/** Where a line stands: earnings are payable once their month is approved. */
export const lineStatus = (
  line: StatementLine,
  approvedThrough: string | null
): LineStatus => {
  switch (line.kind) {
    case "payout":
      return "paid"
    case "reversal":
      return "reversed"
    case "adjustment":
      return "adjustment"
    default:
      return isApproved(line.period, approvedThrough) ? "payable" : "earned"
  }
}

/**
 * What a rep is owed, per currency, across every month. Months the owner has
 * approved (up to `approvedThrough`) are payable; payouts count against them
 * whichever month they were made in, so a short payment leaves the rest due
 * and a payment beyond them shows up as an advance to recover.
 */
export const currencyBalances = ({
  lines,
  approvedThrough,
}: {
  lines: StatementLine[]
  approvedThrough: string | null
}): CurrencyBalance[] => {
  const currencies = [...new Set(lines.map((line) => line.currency_code))].sort()

  return currencies.map((currency) => {
    const own = lines.filter((line) => line.currency_code === currency)
    const sum = (pick: (line: StatementLine) => boolean) =>
      roundMoney(
        MathBN.sum(0, ...own.filter(pick).map((line) => line.amount)),
        currency
      )

    const earned = sum(isEarning)
    const paid = sum((line) => !isEarning(line))
    const approvedEarned = sum(
      (line) => isEarning(line) && isApproved(line.period, approvedThrough)
    )
    const gap = roundMoney(MathBN.sub(approvedEarned, paid), currency)

    return {
      currency_code: currency,
      earned,
      paid,
      balance: roundMoney(MathBN.sub(earned, paid), currency),
      approved_earned: approvedEarned,
      open_earned: roundMoney(MathBN.sub(earned, approvedEarned), currency),
      payable: Math.max(gap, 0),
      to_recover: Math.max(-gap, 0),
    }
  })
}

/** What payouts in the calendar year of `year` ("2026") added up to. */
export const paidInYear = (
  lines: StatementLine[],
  year: string
): Record<string, number> => {
  const totals: Record<string, number> = {}
  for (const line of lines) {
    if (line.kind === "payout" && line.period.startsWith(`${year}-`)) {
      totals[line.currency_code] = roundMoney(
        MathBN.sum(totals[line.currency_code] ?? 0, line.amount),
        line.currency_code
      )
    }
  }

  return totals
}
