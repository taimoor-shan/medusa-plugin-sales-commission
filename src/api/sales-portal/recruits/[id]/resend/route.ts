import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { sendRepInviteAgainWorkflow } from "../../../../../workflows/send-rep-invite-again"
import { loadPortalRecruits } from "../../../../../utils/recruits"
import { portalRep } from "../../../middlewares"
import { PortalResendInviteType } from "../../../validators"

/** Emails the invitation again with a new link and a new expiry; the old link stops working. */
export async function POST(
  req: MedusaRequest<PortalResendInviteType>,
  res: MedusaResponse
) {
  const recruiter = portalRep(req)

  const { result } = await sendRepInviteAgainWorkflow(req.scope).run({
    input: {
      invite_id: req.params.id,
      recruiter_sales_rep_id: recruiter.id,
      locale: req.validatedBody?.locale,
    },
  })

  const { recruits, limits } = await loadPortalRecruits(req.scope, recruiter.id)

  res.json({
    recruit: recruits.find((recruit) => recruit.id === result.id),
    limits,
  })
}
