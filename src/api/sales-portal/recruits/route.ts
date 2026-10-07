import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { createRepInviteWorkflow } from "../../../workflows/create-rep-invite"
import { loadPortalRecruits } from "../../../utils/recruits"
import { portalRep } from "../middlewares"
import { PortalInviteRecruitType } from "../validators"

/**
 * The reps this rep invited, how far along each is, and what Level 2 earns
 * from each. Never the recruits' clients.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json(await loadPortalRecruits(req.scope, portalRep(req).id))
}

/**
 * Invites someone by email. They are emailed a personal link to apply; the
 * owner approves before anything starts. The link itself is never returned
 * here: it goes only to the candidate, who is the one to accept the terms.
 */
export async function POST(
  req: MedusaRequest<PortalInviteRecruitType>,
  res: MedusaResponse
) {
  const recruiter = portalRep(req)

  const { result } = await createRepInviteWorkflow(req.scope).run({
    input: { ...req.validatedBody, recruiter_sales_rep_id: recruiter.id },
  })

  const { recruits, limits } = await loadPortalRecruits(req.scope, recruiter.id)

  res.status(201).json({
    recruit: recruits.find((recruit) => recruit.id === result.id),
    limits,
  })
}
