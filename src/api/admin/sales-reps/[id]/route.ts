import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import { updateSalesRepWorkflow } from "../../../../workflows/update-sales-rep"
import { SALES_REP_FIELDS } from "../query-config"
import { AdminUpdateSalesRepType } from "../validators"

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const {
    data: [salesRep],
  } = await query.graph({
    entity: "sales_rep",
    fields: SALES_REP_FIELDS,
    filters: { id: req.params.id },
  })

  if (!salesRep) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Sales rep ${req.params.id} was not found`
    )
  }

  res.json({ sales_rep: salesRep })
}

export async function POST(
  req: AuthenticatedMedusaRequest<AdminUpdateSalesRepType>,
  res: MedusaResponse
) {
  const { result } = await updateSalesRepWorkflow(req.scope).run({
    input: { id: req.params.id, ...req.validatedBody },
  })

  res.json({ sales_rep: result })
}
