import { MedusaContainer } from "@medusajs/framework/types"
import { reverseRefundedCommissionWorkflow } from "../workflows/reverse-refunded-commission"
import { voidOrderCommissionWorkflow } from "../workflows/void-order-commission"

/**
 * What a refund does to the order's commission: a refund of the whole order
 * voids it, a part refund takes back that part. Safe to repeat, so the
 * nightly reconcile runs it for every recent refund again.
 */
export const applyRefundToCommission = async (
  container: MedusaContainer,
  orderId: string
): Promise<{ voided: number; reversed: number }> => {
  const { result: voided } = await voidOrderCommissionWorkflow(container).run({
    input: { order_id: orderId, reason: "order_refunded" },
  })
  if (voided?.length) {
    return { voided: voided.length, reversed: 0 }
  }

  const { result: reversed } = await reverseRefundedCommissionWorkflow(container).run({
    input: { order_id: orderId },
  })

  return { voided: 0, reversed: reversed?.length ?? 0 }
}
