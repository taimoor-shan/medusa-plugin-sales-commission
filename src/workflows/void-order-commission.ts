import { useQueryGraphStep } from "@medusajs/medusa/core-flows"
import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { isFullyRefunded } from "../lib/refund"
import {
  VoidReason,
  voidOrderCommissionStep,
} from "./steps/void-order-commission"

export type VoidOrderCommissionWorkflowInput = {
  order_id: string
  reason: VoidReason
}

/**
 * Voids an order's commission when the order is canceled, or when it is fully
 * refunded without being canceled. A partial refund changes nothing: those
 * are corrected with a manual adjustment.
 */
export const voidOrderCommissionWorkflow = createWorkflow(
  "void-order-commission",
  function (input: VoidOrderCommissionWorkflowInput) {
    const { data: orders } = useQueryGraphStep({
      entity: "order",
      fields: [
        "id",
        "status",
        "canceled_at",
        "payment_collections.payments.captures.amount",
        "payment_collections.payments.refunds.amount",
      ],
      filters: { id: input.order_id },
    })

    const shouldVoid = transform({ input, orders }, ({ input, orders }) => {
      const order = orders[0]
      if (!order) {
        return false
      }
      const canceled = !!order.canceled_at || order.status === "canceled"
      if (input.reason === "order_canceled") {
        return canceled
      }
      // Canceling refunds the payments too; the cancellation is the reason then
      return (
        !canceled &&
        isFullyRefunded(
          (order.payment_collections ?? []).flatMap(
            (collection) => collection?.payments ?? []
          ) as any[]
        )
      )
    })

    const voided = when({ shouldVoid }, ({ shouldVoid }) => shouldVoid).then(
      () =>
        voidOrderCommissionStep(
          transform({ input }, ({ input }) => ({
            order_id: input.order_id,
            reason: input.reason,
            voided_at: new Date(),
          }))
        )
    )

    return new WorkflowResponse(voided)
  }
)
