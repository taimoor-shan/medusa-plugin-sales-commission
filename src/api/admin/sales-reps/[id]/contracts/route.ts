import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { uploadSalesRepContractWorkflow } from "../../../../../workflows/upload-sales-rep-contract"
import { CONTRACT_FIELDS } from "../../query-config"
import { AdminUploadSalesRepContractType } from "../../validators"

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data: contracts } = await query.graph({
    entity: "sales_rep_contract",
    fields: CONTRACT_FIELDS,
    filters: { sales_rep_id: req.params.id },
    pagination: { order: { created_at: "DESC" } },
  })

  res.json({ contracts })
}

export async function POST(
  req: AuthenticatedMedusaRequest<AdminUploadSalesRepContractType>,
  res: MedusaResponse
) {
  const { result } = await uploadSalesRepContractWorkflow(req.scope).run({
    input: {
      ...req.validatedBody,
      sales_rep_id: req.params.id,
      uploaded_by: req.auth_context.actor_id,
    },
  })

  res.json({ contract: result })
}
