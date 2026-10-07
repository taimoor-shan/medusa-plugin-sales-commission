import { MathBN } from "@medusajs/framework/utils"
import { currencyBalances } from "./balance"
import { roundMoney } from "./money"
import { StatementLine } from "./report"

export type PaymentRunRow = {
  sales_rep_id: string
  sales_rep_name: string
  sales_rep_email: string
  currency_code: string
  /** What can be paid now */
  payable: number
  /** What the rep was paid beyond approved earnings; netted before anything is paid */
  to_recover: number
  /** Earned after the last approved month, not payable yet */
  open_earned: number
  /** Part of `payable` that is left over from months before the last approved one */
  brought_forward: number
  /** Payable, but less than the minimum payout: it rolls over to the next run */
  below_minimum: boolean
}

/**
 * Who has something to be paid, or to be netted: one row per rep and currency
 * with a payable amount or an advance to recover. `minimums` is per lowercase
 * currency code; a currency without one has no minimum.
 */
export const paymentRunRows = ({
  reps,
  lines,
  approvedThrough,
  minimums = {},
}: {
  reps: { id: string; name: string; email: string }[]
  lines: StatementLine[]
  approvedThrough: string | null
  minimums?: Record<string, number>
}): PaymentRunRow[] =>
  [...reps]
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((rep) => {
      const own = lines.filter((line) => line.sales_rep_id === rep.id)

      return currencyBalances({ lines: own, approvedThrough })
        .filter((balance) => balance.payable > 0 || balance.to_recover > 0)
        .map((balance) => {
          const latest = approvedThrough
            ? roundMoney(
                MathBN.sum(
                  0,
                  ...own
                    .filter(
                      (line) =>
                        line.kind !== "payout" &&
                        line.currency_code === balance.currency_code &&
                        line.period === approvedThrough
                    )
                    .map((line) => line.amount)
                ),
                balance.currency_code
              )
            : 0
          const minimum = minimums[balance.currency_code] ?? 0

          return {
            sales_rep_id: rep.id,
            sales_rep_name: rep.name,
            sales_rep_email: rep.email,
            currency_code: balance.currency_code,
            payable: balance.payable,
            to_recover: balance.to_recover,
            open_earned: balance.open_earned,
            brought_forward: Math.max(
              roundMoney(
                MathBN.sub(balance.payable, Math.max(latest, 0)),
                balance.currency_code
              ),
              0
            ),
            below_minimum: balance.payable > 0 && balance.payable < minimum,
          }
        })
    })
