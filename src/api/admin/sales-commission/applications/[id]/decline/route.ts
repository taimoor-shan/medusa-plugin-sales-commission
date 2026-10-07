import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { declineRepApplicationWorkflow } from "../../../../../../workflows/decline-rep-application"
import { AdminDeclineApplicationType } from "../../validators"

/** Declines an application. The candidate and the recruiter are told, without the reason. */
export async function POST(
  req: AuthenticatedMedusaRequest<AdminDeclineApplicationType>,
  res: MedusaResponse
) {
  await declineRepApplicationWorkflow(req.scope).run({
    input: {
      invite_id: req.params.id,
      reason: req.validatedBody.reason,
      actor_id: req.auth_context.actor_id,
    },
  })

  res.json({ id: req.params.id, status: "declined" })
}
