import { BigNumberInput } from "@medusajs/framework/types"
import { MathBN } from "@medusajs/framework/utils"
import { roundMoney } from "./money"

export type PartialRefundEntry = {
  id: string
  sales_rep_id: string
  type: "direct" | "level2"
  order_id: string
  order_display_id: number
  /** The order's currency; `amount` is in it */
  currency_code: string
  amount: BigNumberInput
  /** The currency the rep is paid in, and the commission in it. Missing means the order's */
  settlement_currency_code?: string | null
  settlement_amount?: BigNumberInput | null
}

/** A partial refund adjustment already made: `source_id` is the entry it takes back from. */
export type EarlierAdjustment = { source_id: string | null; amount: BigNumberInput }

export type RefundAdjustmentDraft = {
  sales_rep_id: string
  currency_code: string
  /** Negative to take commission back, positive to give it back */
  amount: number
  order_id: string | null
  kind: "partial_refund"
  source_id: string
  reason: string
}

const settlementOf = (entry: PartialRefundEntry) => ({
  currency: entry.settlement_currency_code ?? entry.currency_code,
  amount: entry.settlement_amount ?? entry.amount,
})

/** What an entry's earlier partial refund adjustments add up to (zero or negative). */
const alreadyAdjusted = (
  entry: PartialRefundEntry,
  previous: EarlierAdjustment[],
  currency: string
) =>
  roundMoney(
    MathBN.sum(
      0,
      ...previous.filter((row) => row.source_id === entry.id).map((row) => row.amount)
    ),
    currency
  )

const draft = (
  entry: PartialRefundEntry,
  currency: string,
  amount: number,
  reason: { direct: string; level2: string }
): RefundAdjustmentDraft => ({
  sales_rep_id: entry.sales_rep_id,
  currency_code: currency,
  amount,
  // Level 2 is earned on another rep's client: it names neither the order nor the client
  order_id: entry.type === "direct" ? entry.order_id : null,
  kind: "partial_refund",
  source_id: entry.id,
  reason: entry.type === "direct" ? reason.direct : reason.level2,
})

const percent = (share: number) => `${Math.round(share * 1000) / 10}%`

/**
 * The adjustments that take back the refunded share of each entry. A refund
 * only reaches the commission as a share of the amount captured, so each
 * entry loses the same share of what it earned, at the rate fixed when it was
 * earned. The adjustments are cumulative: they add or give back only the
 * difference to what earlier ones already took, so running this again for the
 * same refunds changes nothing.
 */
export const partialRefundAdjustments = ({
  entries,
  share,
  previous,
}: {
  entries: PartialRefundEntry[]
  share: number
  previous: EarlierAdjustment[]
}): RefundAdjustmentDraft[] =>
  entries.flatMap((entry) => {
    const { currency, amount } = settlementOf(entry)
    const target = roundMoney(MathBN.mult(amount, share), currency)
    const taken = -alreadyAdjusted(entry, previous, currency)
    const difference = roundMoney(MathBN.sub(target, taken), currency)
    if (difference === 0) {
      return []
    }

    const text = `${percent(share)} refunded`
    return [
      draft(entry, currency, -difference, {
        direct: `Partial refund of order #${entry.order_display_id}: ${text}`,
        level2: `Partial refund of a referred rep's client order: ${text}`,
      }),
    ]
  })

/**
 * The adjustments that give back what partial refunds took when the whole
 * order is voided after all: the void takes back the full commission, so the
 * earlier partial amounts must not be taken twice.
 */
export const partialRefundOffsets = ({
  entries,
  previous,
  why,
}: {
  entries: PartialRefundEntry[]
  previous: EarlierAdjustment[]
  why: "order_canceled" | "order_refunded"
}): RefundAdjustmentDraft[] =>
  entries.flatMap((entry) => {
    const { currency } = settlementOf(entry)
    const taken = alreadyAdjusted(entry, previous, currency)
    if (taken === 0) {
      return []
    }

    const outcome = why === "order_canceled" ? "canceled" : "refunded in full"
    return [
      draft(entry, currency, -taken, {
        direct: `Offsets the partial refunds of order #${entry.order_display_id}: the order was ${outcome}`,
        level2: `Offsets earlier partial refunds: the order was ${outcome}`,
      }),
    ]
  })
