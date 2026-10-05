import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createCommissionPayoutWorkflow } from "../../../../../workflows/create-commission-payout"
import { AdminCreateCommissionPayoutType } from "../../../sales-commission/validators"

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data: payouts } = await query.graph({
    entity: "commission_payout",
    fields: [
      "id",
      "currency_code",
      "amount",
      "period",
      "paid_at",
      "reference",
      "created_by",
      "created_at",
    ],
    filters: { sales_rep_id: req.params.id },
    pagination: { order: { paid_at: "DESC" } },
  })

  res.json({ payouts })
}

export async function POST(
  req: AuthenticatedMedusaRequest<AdminCreateCommissionPayoutType>,
  res: MedusaResponse
) {
  const { result } = await createCommissionPayoutWorkflow(req.scope).run({
    input: {
      ...req.validatedBody,
      sales_rep_id: req.params.id,
      created_by: req.auth_context.actor_id,
    },
  })

  res.json({ payout: result })
}
