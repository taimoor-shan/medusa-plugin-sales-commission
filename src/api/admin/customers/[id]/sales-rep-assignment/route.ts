import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { assignClientWorkflow } from "../../../../../workflows/assign-client"
import { endClientAssignmentWorkflow } from "../../../../../workflows/end-client-assignment"
import { AdminAssignClientType } from "../../validators"

const ASSIGNMENT_FIELDS = [
  "id",
  "customer_id",
  "commission_rate",
  "starts_at",
  "ends_at",
  "created_by",
  "ended_by",
  "source",
  "link_code",
  "created_at",
  "sales_rep.id",
  "sales_rep.name",
  "sales_rep.email",
  "sales_rep.is_active",
]

/** The customer's current salesperson and their full assignment history. */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data: history } = await query.graph({
    entity: "client_assignment",
    fields: ASSIGNMENT_FIELDS,
    filters: { customer_id: req.params.id },
    pagination: { order: { starts_at: "DESC", created_at: "DESC" } },
  })

  res.json({
    current: history.find((assignment) => assignment.ends_at === null) ?? null,
    history,
  })
}

/** Assign, move to another rep, or change the rate. */
export async function POST(
  req: AuthenticatedMedusaRequest<AdminAssignClientType>,
  res: MedusaResponse
) {
  const { result } = await assignClientWorkflow(req.scope).run({
    input: {
      ...req.validatedBody,
      customer_id: req.params.id,
      actor_id: req.auth_context.actor_id,
    },
  })

  res.json({ assignment: result })
}

/** End the current assignment; orders placed afterwards earn no commission. */
export async function DELETE(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const { result } = await endClientAssignmentWorkflow(req.scope).run({
    input: {
      customer_id: req.params.id,
      actor_id: req.auth_context.actor_id,
    },
  })

  res.json({ assignment: result })
}
