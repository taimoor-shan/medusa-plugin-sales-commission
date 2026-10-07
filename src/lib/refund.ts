import { BigNumberInput } from "@medusajs/framework/types"
import { MathBN } from "@medusajs/framework/utils"

type PaymentAmounts = {
  captures?: { amount: BigNumberInput }[] | null
  refunds?: { amount: BigNumberInput }[] | null
}

/** True once refunds have given back everything captured on the order. */
export const isFullyRefunded = (payments: PaymentAmounts[]): boolean => {
  const total = (pick: (payment: PaymentAmounts) => { amount: BigNumberInput }[]) =>
    MathBN.sum(0, ...payments.flatMap(pick).map((line) => line.amount))

  const captured = total((payment) => payment.captures ?? [])
  const refunded = total((payment) => payment.refunds ?? [])

  return MathBN.gt(captured, 0) && MathBN.gte(refunded, captured)
}

/**
 * The share of what was captured that refunds have given back so far, from 0
 * to 1. A refund can't give back more than was captured, so it stops at 1.
 */
export const refundedShare = (payments: PaymentAmounts[]): number => {
  const total = (pick: (payment: PaymentAmounts) => { amount: BigNumberInput }[]) =>
    MathBN.sum(0, ...payments.flatMap(pick).map((line) => line.amount))

  const captured = total((payment) => payment.captures ?? [])
  if (!MathBN.gt(captured, 0)) {
    return 0
  }
  const share = MathBN.div(total((payment) => payment.refunds ?? []), captured)

  return MathBN.lt(share, 1) ? share.toNumber() : 1
}
