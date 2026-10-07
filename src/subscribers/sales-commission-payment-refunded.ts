import { SubscriberArgs, type SubscriberConfig } from "@medusajs/framework"
import { orderIdsForPayments } from "../utils/orders-for-payments"
import { applyRefundToCommission } from "../utils/refunds"

export default async function salesCommissionPaymentRefunded({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve("logger")

  try {
    for (const orderId of await orderIdsForPayments(container, [data.id])) {
      const { voided, reversed } = await applyRefundToCommission(container, orderId)
      if (voided) {
        logger.info(
          `[sales-commission] Voided ${voided} commission entries of refunded order ${orderId}`
        )
      } else if (reversed) {
        logger.info(
          `[sales-commission] Took back the refunded share of ${reversed} commission entries of order ${orderId}`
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
