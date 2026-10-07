import { MathBN, MedusaError } from "@medusajs/framework/utils"
import { roundMoney } from "../lib/money"
import { isPeriod, toPeriod } from "../lib/period"
import { StatementLine } from "../lib/report"
import { payableFor } from "./balances"
import { assertMoney, assertPayoutCurrency } from "./payout-rules"

const invalid = (message: string) =>
  new MedusaError(MedusaError.Types.INVALID_DATA, message)

export type PayoutInput = {
  sales_rep_id: string
  currency_code: string
  amount: number
  /** The month it was paid in; defaults to the month of `paid_at` */
  period?: string | null
  paid_at: Date
  reference?: string | null
  created_by?: string | null
  run_id?: string | null
}

export type PayoutDraft = {
  sales_rep_id: string
  currency_code: string
  amount: number
  period: string
  paid_at: Date
  reference: string | null
  run_id: string | null
  payable_before: number
  created_by: string | null
}

/**
 * Checks a payout and works out what was payable when it was made. Paying
 * less than that leaves the rest due; paying more is an advance, recovered
 * from what the rep earns next.
 */
export const draftPayout = ({
  rep,
  input,
  lines,
  approvedThrough,
  timezone,
}: {
  rep: { id: string; name: string; payout_currency_code?: string | null }
  input: PayoutInput
  lines: StatementLine[]
  approvedThrough: string | null
  timezone: string
}): { payout: PayoutDraft; excess: number } => {
  if (!(input.amount > 0)) {
    throw invalid("A payout must be more than zero")
  }
  assertMoney(input.amount, input.currency_code, "A payout")
  assertPayoutCurrency(rep, input.currency_code)
  if (Number.isNaN(new Date(input.paid_at).getTime())) {
    throw invalid("A payout needs a valid payment date")
  }
  if (input.period && !isPeriod(input.period)) {
    throw invalid(`${input.period} is not a month (YYYY-MM)`)
  }

  const currency = input.currency_code.toLowerCase()
  const payable = payableFor({
    lines,
    salesRepId: rep.id,
    currencyCode: currency,
    approvedThrough,
  })

  return {
    payout: {
      sales_rep_id: rep.id,
      currency_code: currency,
      amount: input.amount,
      period: input.period ?? toPeriod(input.paid_at, timezone),
      paid_at: input.paid_at,
      reference: input.reference?.trim() || null,
      run_id: input.run_id ?? null,
      payable_before: payable,
      created_by: input.created_by ?? null,
    },
    excess: Math.max(roundMoney(MathBN.sub(input.amount, payable), currency), 0),
  }
}
