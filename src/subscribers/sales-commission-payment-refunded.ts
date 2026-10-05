import { SubscriberArgs, type SubscriberConfig } from "@medusajs/framework"
import { orderIdsForPayments } from "../utils/orders-for-payments"
import { voidOrderCommissionWorkflow } from "../workflows/void-order-commission"

export default async function salesCommissionPaymentRefunded({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve("logger")

  try {
    for (const orderId of await orderIdsForPayments(container, [data.id])) {
      const { result } = await voidOrderCommissionWorkflow(container).run({
        input: { order_id: orderId, reason: "order_refunded" },
      })
      if (result?.length) {
        logger.info(
          `[sales-commission] Voided ${result.length} commission entries of refunded order ${orderId}`
        )
      } else {
        logger.info(
          `[sales-commission] Order ${orderId} was refunded in part; adjust its commission by hand if needed`
        )
      }
    }
  } catch (error) {
    logger.error(
      `[sales-commission] Failed to handle refund of payment ${data.id}: ${error.message}`
    )
  }
}

export const config: SubscriberConfig = {
  event: "payment.refunded",
  context: { subscriberId: "sales-commission-payment-refunded" },
}
