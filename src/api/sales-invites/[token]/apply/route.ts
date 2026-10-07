import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { submitRepApplicationWorkflow } from "../../../../workflows/submit-rep-application"
import { ApplyToInviteType } from "../../validators"

/**
 * A candidate applies through their invite link. Public, like the page. The
 * application is only a request: the owner approves it before anything is
 * created or paid.
 */
export async function POST(
  req: MedusaRequest<ApplyToInviteType>,
  res: MedusaResponse
) {
  res.setHeader("Cache-Control", "no-store")

  const { result } = await submitRepApplicationWorkflow(req.scope).run({
    input: { ...req.validatedBody, token: req.params.token },
  })

  res.status(201).json({ application: result })
}
