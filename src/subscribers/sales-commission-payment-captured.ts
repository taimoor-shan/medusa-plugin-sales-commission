import { SubscriberArgs, type SubscriberConfig } from "@medusajs/framework"
import { orderIdsForPayments } from "../utils/orders-for-payments"
import { recordOrderCommissionWorkflow } from "../workflows/record-order-commission"

/**
 * A captured payment is "payment received": Make.com captures the bank
 * transfer when Billingo sees it, or an admin clicks Capture.
 */
export default async function salesCommissionPaymentCaptured({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve("logger")

  try {
    for (const orderId of await orderIdsForPayments(container, [data.id])) {
      const { result } = await recordOrderCommissionWorkflow(container).run({
        input: { order_id: orderId },
      })
      if (result.length) {
        logger.info(
          `[sales-commission] Recorded ${result.length} commission entries for order ${orderId}`
        )
      }
    }
  } catch (error) {
    logger.error(
      `[sales-commission] Failed to record commission for payment ${data.id}: ${error.message}`
    )
  }
}

export const config: SubscriberConfig = {
  event: "payment.captured",
  context: { subscriberId: "sales-commission-payment-captured" },
}
