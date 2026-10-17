import { SubscriberArgs, type SubscriberConfig } from "@medusajs/framework"
import { claimClientLink } from "../utils/client-links"

/**
 * A new account. When the storefront saw a client link on the way (it puts the
 * code in the customer's metadata), the client is linked to that rep. Accounts
 * without a code are none of this plugin's business, and cost one query.
 */
export default async function salesCommissionCustomerCreated({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve("logger")

  try {
    const result = await claimClientLink(container, data.id)
    if (result.status === "claimed") {
      logger.info(
        `[sales-commission] Client link: customer ${data.id} came through a rep's link (${result.outcome})`
      )
    }
  } catch (error) {
    logger.error(
      `[sales-commission] Failed to apply the client link of customer ${data.id}: ${error.message}`
    )
  }
}

export const config: SubscriberConfig = {
  event: "customer.created",
  context: { subscriberId: "sales-commission-customer-created" },
}
