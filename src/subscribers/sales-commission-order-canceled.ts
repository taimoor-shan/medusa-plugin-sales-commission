import { SubscriberArgs, type SubscriberConfig } from "@medusajs/framework"
import { voidOrderCommissionWorkflow } from "../workflows/void-order-commission"

export default async function salesCommissionOrderCanceled({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve("logger")

  try {
    const { result } = await voidOrderCommissionWorkflow(container).run({
      input: { order_id: data.id, reason: "order_canceled" },
    })
    if (result?.length) {
      logger.info(
        `[sales-commission] Voided ${result.length} commission entries of canceled order ${data.id}`
      )
    }
  } catch (error) {
    logger.error(
      `[sales-commission] Failed to void commission of order ${data.id}: ${error.message}`
    )
  }
}

export const config: SubscriberConfig = {
  event: "order.canceled",
  context: { subscriberId: "sales-commission-order-canceled" },
}
