import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

/** The orders paid through the given payments' payment collections. */
export const orderIdsForPayments = async (
  container: MedusaContainer,
  paymentIds: string[]
): Promise<string[]> => {
  if (!paymentIds.length) {
    return []
  }
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: payments } = await query.graph({
    entity: "payment",
    fields: ["id", "payment_collection_id"],
    filters: { id: paymentIds },
  })
  const collectionIds = [
    ...new Set(payments.map((payment) => payment.payment_collection_id)),
  ]
  if (!collectionIds.length) {
    return []
  }

  const { data: links } = await query.graph({
    entity: "order_payment_collection",
    fields: ["order_id"],
    filters: { payment_collection_id: collectionIds },
  })

  return [...new Set(links.map((link) => link.order_id))]
}
