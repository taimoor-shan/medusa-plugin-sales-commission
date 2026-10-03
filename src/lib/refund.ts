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
