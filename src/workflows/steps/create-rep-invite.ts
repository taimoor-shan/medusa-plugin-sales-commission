import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { inviteExpiry, inviteState, newInviteToken } from "../../lib/invite"
import { RECRUITING_ERRORS as CODES, RecruitingErrorCode } from "../../lib/recruiting-errors"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"
import { normalizeLocale, recruitingSettings } from "../../utils/invites"
import { normalizeEmail } from "./sales-rep-email"

export type CreateRepInviteStepInput = {
  recruiter_sales_rep_id: string
  name: string
  email: string
  note?: string | null
  locale?: string | null
}

const invalid = (message: string, code: RecruitingErrorCode) =>
  new MedusaError(MedusaError.Types.INVALID_DATA, message, code)

/**
 * Invites someone on a rep's behalf. The invite is an application waiting to
 * happen, not a rep: it needs the owner's approval before anything is paid.
 * One email can have one invite open at a time (the first one wins); an invite
 * whose link ran out no longer blocks it. Returns the secret link token, which
 * is not stored and goes only to the candidate's email.
 */
export const createRepInviteStep = createStep(
  "create-rep-invite",
  async (input: CreateRepInviteStepInput, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    const settings = recruitingSettings(service)
    const now = new Date()
    const email = normalizeEmail(input.email)

    const recruiter = await service.retrieveSalesRep(input.recruiter_sales_rep_id)
    if (!recruiter.is_active || !recruiter.auth_identity_id) {
      throw invalid("Only a rep with portal access can invite someone", CODES.RECRUITER_NOT_ALLOWED)
    }
    if (email === recruiter.email) {
      throw invalid("You can't invite yourself", CODES.INVITE_SELF)
    }

    const [existingRep] = await service.listSalesReps(
      { email },
      { take: 1, select: ["id"] }
    )
    if (existingRep) {
      throw invalid(`${email} is already a sales rep`, CODES.INVITE_ALREADY_REP)
    }

    const open = await service.listRepInvites({
      email,
      status: ["invited", "applied"],
    })
    const lapsed = open.filter((invite) => inviteState(invite, now) === "expired")
    const blocking = open.filter((invite) => !lapsed.includes(invite))
    for (const invite of blocking) {
      if (invite.status === "applied") {
        throw invalid(
          `${email} has already applied and is waiting for the owner's decision`,
          CODES.INVITE_APPLIED
        )
      }
      throw invite.recruiter_sales_rep_id === recruiter.id
        ? invalid(
            `You have already invited ${email}. Send that invitation again instead`,
            CODES.INVITE_DUPLICATE_OWN
          )
        : invalid(`${email} has already been invited`, CODES.INVITE_DUPLICATE_OTHER)
    }

    const waiting = (
      await service.listRepInvites({
        recruiter_sales_rep_id: recruiter.id,
        status: ["invited", "applied"],
      })
    ).filter((invite) => inviteState(invite, now) !== "expired")
    if (waiting.length >= settings.max_open_invites) {
      throw invalid(
        `You already have ${waiting.length} invitations waiting. Cancel one, or wait until they are answered`,
        CODES.INVITE_LIMIT
      )
    }

    // The link ran out, so the email is free for a new invite
    if (lapsed.length) {
      await service.updateRepInvites(
        lapsed.map((invite) => ({
          id: invite.id,
          status: "canceled" as const,
          decided_at: now,
          decision_reason: "The link expired and the email was invited again",
        }))
      )
    }

    const { token, hash } = newInviteToken()
    const invite = await service.createRepInvites({
      recruiter_sales_rep_id: recruiter.id,
      email,
      name: input.name.trim(),
      note: input.note?.trim() || null,
      token_hash: hash,
      status: "invited",
      expires_at: inviteExpiry(now, settings.invite_days),
      locale: normalizeLocale(input.locale),
      last_sent_at: now,
    })

    return new StepResponse(
      { invite, token, recruiter_name: recruiter.name },
      { id: invite.id, lapsed: lapsed.map((row) => row.id) }
    )
  },
  async (prior, { container }) => {
    if (!prior) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.deleteRepInvites(prior.id)
    if (prior.lapsed.length) {
      await service.updateRepInvites(
        prior.lapsed.map((id) => ({
          id,
          status: "invited" as const,
          decided_at: null,
          decision_reason: null,
        }))
      )
    }
  }
)
