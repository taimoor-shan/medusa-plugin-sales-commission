import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

/** The rep's clients, current and past, newest assignment first. */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data: clients } = await query.graph({
    entity: "client_assignment",
    fields: [
      "id",
      "customer_id",
      "commission_rate",
      "starts_at",
      "ends_at",
      "source",
      "customer.id",
      "customer.email",
      "customer.company_name",
      "customer.first_name",
      "customer.last_name",
    ],
    filters: { sales_rep_id: req.params.id },
    pagination: { order: { starts_at: "DESC", created_at: "DESC" } },
  })

  res.json({ clients })
}
