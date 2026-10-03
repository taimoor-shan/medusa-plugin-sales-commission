import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createSalesRepWorkflow } from "../../../workflows/create-sales-rep"
import {
  AdminCreateSalesRepType,
  AdminGetSalesRepsParamsType,
} from "./validators"

export async function GET(
  req: AuthenticatedMedusaRequest<unknown, AdminGetSalesRepsParamsType>,
  res: MedusaResponse
) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data: salesReps, metadata } = await query.graph({
    entity: "sales_rep",
    fields: req.queryConfig.fields,
    filters: req.filterableFields,
    pagination: req.queryConfig.pagination,
  })

  res.json({
    sales_reps: salesReps,
    count: metadata!.count,
    offset: metadata!.skip,
    limit: metadata!.take,
  })
}

export async function POST(
  req: AuthenticatedMedusaRequest<AdminCreateSalesRepType>,
  res: MedusaResponse
) {
  const { result } = await createSalesRepWorkflow(req.scope).run({
    input: req.validatedBody,
  })

  res.json({ sales_rep: result })
}
