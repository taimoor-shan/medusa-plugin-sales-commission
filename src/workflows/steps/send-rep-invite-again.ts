import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { inviteExpiry, newInviteToken } from "../../lib/invite"
import { RECRUITING_ERRORS as CODES, RecruitingErrorCode } from "../../lib/recruiting-errors"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"
import {
  normalizeLocale,
  recruitingSettings,
  RESEND_COOLDOWN_MS,
} from "../../utils/invites"

export type SendRepInviteAgainStepInput = {
  invite_id: string
  recruiter_sales_rep_id: string
  locale?: string | null
}

const invalid = (message: string, code: RecruitingErrorCode) =>
  new MedusaError(MedusaError.Types.INVALID_DATA, message, code)

/**
 * Gives an invite nobody has answered a new link and a new expiry. The old
 * link stops working, so a link that was forwarded or mistyped can be
 * replaced. Only the rep who invited can do this, and not within a minute of
 * the last send.
 */
export const sendRepInviteAgainStep = createStep(
  "send-rep-invite-again",
  async (input: SendRepInviteAgainStepInput, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    const settings = recruitingSettings(service)
    const now = new Date()

    const [invite] = await service.listRepInvites(
      { id: input.invite_id, recruiter_sales_rep_id: input.recruiter_sales_rep_id },
      { take: 1 }
    )
    if (!invite) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Invitation not found")
    }
    if (invite.status !== "invited") {
      throw invalid(
        "Only an invitation that hasn't been answered can be sent again",
        CODES.INVITE_NOT_PENDING
      )
    }
    if (
      invite.last_sent_at &&
      now.getTime() - new Date(invite.last_sent_at).getTime() < RESEND_COOLDOWN_MS
    ) {
      throw invalid("Wait a minute before sending the invitation again", CODES.INVITE_COOLDOWN)
    }

    const recruiter = await service.retrieveSalesRep(input.recruiter_sales_rep_id)
    const [existingRep] = await service.listSalesReps(
      { email: invite.email },
      { take: 1, select: ["id"] }
    )
    if (existingRep) {
      throw invalid(`${invite.email} is already a sales rep`, CODES.INVITE_ALREADY_REP)
    }

    const { token, hash } = newInviteToken()
    const updated = await service.updateRepInvites({
      id: invite.id,
      token_hash: hash,
      expires_at: inviteExpiry(now, settings.invite_days),
      last_sent_at: now,
      locale: normalizeLocale(input.locale) ?? invite.locale,
    })

    return new StepResponse(
      { invite: updated, token, recruiter_name: recruiter.name },
      {
        id: invite.id,
        token_hash: invite.token_hash,
        expires_at: invite.expires_at,
        last_sent_at: invite.last_sent_at,
        locale: invite.locale,
      }
    )
  },
  async (prior, { container }) => {
    if (!prior) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.updateRepInvites(prior)
  }
)
