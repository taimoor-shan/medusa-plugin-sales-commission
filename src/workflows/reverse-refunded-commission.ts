import { useQueryGraphStep } from "@medusajs/medusa/core-flows"
import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { isFullyRefunded, refundedShare } from "../lib/refund"
import { reversePartialRefundStep } from "./steps/reverse-partial-refund"

export type ReverseRefundedCommissionWorkflowInput = {
  order_id: string
}

/**
 * Takes back commission in proportion to what an order has refunded so far.
 * Does nothing for an order that is canceled or refunded in full: those void
 * the commission instead.
 */
export const reverseRefundedCommissionWorkflow = createWorkflow(
  "reverse-refunded-commission",
  function (input: ReverseRefundedCommissionWorkflowInput) {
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

    const share = transform({ orders }, ({ orders }) => {
      const order = orders[0]
      if (!order || order.canceled_at || order.status === "canceled") {
        return 0
      }
      const payments = (order.payment_collections ?? []).flatMap(
        (collection) => collection?.payments ?? []
      ) as any[]

      return isFullyRefunded(payments) ? 0 : refundedShare(payments)
    })

    const reversed = when({ share }, ({ share }) => share > 0).then(() =>
      reversePartialRefundStep(
        transform({ input, share }, ({ input, share }) => ({
          order_id: input.order_id,
          share,
        }))
      )
    )

    return new WorkflowResponse(reversed)
  }
)
