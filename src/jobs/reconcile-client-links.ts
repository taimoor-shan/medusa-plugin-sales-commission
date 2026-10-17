import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { normalizeClientLinkCode } from "../lib/client-link"
import { CLIENT_LINK_METADATA_KEY, claimClientLink } from "../utils/client-links"

const LOOKBACK_DAYS = 3

/**
 * Applies the client link of every account created since `since` that carries
 * one and has no answer yet. Applying is idempotent, so this only fills in
 * what a lost `customer.created` event left out.
 */
export const reconcileClientLinks = async (
  container: MedusaContainer,
  { since }: { since: Date }
) => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  const { data: customers } = await query.graph({
    entity: "customer",
    fields: ["id", "metadata"],
    filters: { created_at: { $gte: since }, has_account: true },
  })

  let claimed = 0
  for (const customer of customers) {
    if (!normalizeClientLinkCode(customer.metadata?.[CLIENT_LINK_METADATA_KEY])) {
      continue
    }
    try {
      const result = await claimClientLink(container, customer.id)
      claimed += result.status === "claimed" ? 1 : 0
    } catch (error) {
      logger.error(
        `[sales-commission] Reconcile: client link of customer ${customer.id} failed: ${error.message}`
      )
    }
  }

  return { claimed }
}

export default async function reconcileClientLinksJob(
  container: MedusaContainer
) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const since = new Date(Date.now() - LOOKBACK_DAYS * 24 * 60 * 60 * 1000)

  const { claimed } = await reconcileClientLinks(container, { since })

  if (claimed) {
    logger.info(
      `[sales-commission] Reconciled client links of the last ${LOOKBACK_DAYS} days: ${claimed} applied`
    )
  }
}

export const config = {
  name: "reconcile-sales-client-links",
  schedule: "30 2 * * *",
}
