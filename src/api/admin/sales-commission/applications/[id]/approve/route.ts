import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { approveRepApplicationWorkflow } from "../../../../../../workflows/approve-rep-application"
import { AdminApproveApplicationType } from "../../validators"

/**
 * Approves an application: creates the rep, links the recruiter on the given
 * Level 2 terms from today, gives the rep a portal login and emails them a
 * link to set a password. All or nothing.
 */
export async function POST(
  req: AuthenticatedMedusaRequest<AdminApproveApplicationType>,
  res: MedusaResponse
) {
  const { level2_months, ...rest } = req.validatedBody

  const { result } = await approveRepApplicationWorkflow(req.scope).run({
    input: {
      ...rest,
      invite_id: req.params.id,
      level2_months: level2_months ?? null,
      actor_id: req.auth_context.actor_id,
    },
  })

  res.json({ sales_rep: result.sales_rep })
}
