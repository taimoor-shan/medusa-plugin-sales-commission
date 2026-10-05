import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createCommissionAdjustmentWorkflow } from "../../../../../workflows/create-commission-adjustment"
import { AdminCreateCommissionAdjustmentType } from "../../../sales-commission/validators"

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data: adjustments } = await query.graph({
    entity: "commission_adjustment",
    fields: [
      "id",
      "currency_code",
      "amount",
      "period",
      "reason",
      "order_id",
      "created_by",
      "created_at",
    ],
    filters: { sales_rep_id: req.params.id },
    pagination: { order: { created_at: "DESC" } },
  })

  res.json({ adjustments })
}

export async function POST(
  req: AuthenticatedMedusaRequest<AdminCreateCommissionAdjustmentType>,
  res: MedusaResponse
) {
  const { result } = await createCommissionAdjustmentWorkflow(req.scope).run({
    input: {
      ...req.validatedBody,
      sales_rep_id: req.params.id,
      created_by: req.auth_context.actor_id,
    },
  })

  res.json({ adjustment: result })
}
