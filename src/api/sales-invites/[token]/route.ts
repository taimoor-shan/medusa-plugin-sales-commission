import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { hashInviteToken, inviteState, isInviteToken } from "../../../lib/invite"
import { RECRUITING_ERRORS } from "../../../lib/recruiting-errors"
import { SALES_COMMISSION_MODULE } from "../../../modules/sales-commission"
import SalesCommissionModuleService from "../../../modules/sales-commission/service"

/**
 * What a candidate sees on their invite page. Public: the personal link is
 * the credential, a secret nobody can guess, so an unknown, mistyped or
 * withdrawn link all answer the same way.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service: SalesCommissionModuleService = req.scope.resolve(
    SALES_COMMISSION_MODULE
  )
  res.setHeader("Cache-Control", "no-store")

  const token = req.params.token
  const [invite] = isInviteToken(token)
    ? await service.listRepInvites({ token_hash: hashInviteToken(token) }, { take: 1 })
    : []
  if (!invite || invite.status === "canceled") {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "This invitation link isn't valid",
      RECRUITING_ERRORS.LINK_INVALID
    )
  }

  const recruiter = await service.retrieveSalesRep(invite.recruiter_sales_rep_id)

  res.json({
    invite: {
      state: inviteState(invite, new Date()),
      recruiter_name: recruiter.name,
      name: invite.name,
      email: invite.email,
      expires_at: new Date(invite.expires_at).toISOString(),
      applied_at: invite.applied_at ? new Date(invite.applied_at).toISOString() : null,
    },
  })
}
