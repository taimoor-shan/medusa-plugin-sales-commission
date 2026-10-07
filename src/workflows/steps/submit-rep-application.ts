import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { hashInviteToken, inviteState, isInviteToken } from "../../lib/invite"
import { RECRUITING_ERRORS as CODES } from "../../lib/recruiting-errors"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"

export type SubmitRepApplicationStepInput = {
  token: string
  name: string
  phone?: string | null
  company?: string | null
  requested_currency_code?: string | null
  accept_terms: boolean
}

const BAD_LINK = "This invitation link isn't valid"

/**
 * The candidate's application, made from the personal link in their invite.
 * The email stays the one the recruiter invited, so a link can't be used for
 * another address. Applying once uses the link up: nothing is paid and nobody
 * gets access until the owner approves.
 */
export const submitRepApplicationStep = createStep(
  "submit-rep-application",
  async (input: SubmitRepApplicationStepInput, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    const now = new Date()

    if (!isInviteToken(input.token)) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, BAD_LINK, CODES.LINK_INVALID)
    }
    const [invite] = await service.listRepInvites(
      { token_hash: hashInviteToken(input.token) },
      { take: 1 }
    )
    if (!invite) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, BAD_LINK, CODES.LINK_INVALID)
    }

    const state = inviteState(invite, now)
    if (state === "expired") {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "This invitation has expired. Ask the person who invited you to send a new one",
        CODES.LINK_EXPIRED
      )
    }
    if (state === "canceled") {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, BAD_LINK, CODES.LINK_INVALID)
    }
    if (state !== "invited") {
      throw new MedusaError(
        // Not CONFLICT: Medusa answers that with a canned retry message and drops our code
        MedusaError.Types.INVALID_DATA,
        "This invitation has already been used",
        CODES.LINK_USED
      )
    }
    if (!input.accept_terms) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "You need to accept the terms to apply",
        CODES.TERMS_REQUIRED
      )
    }

    const [existingRep] = await service.listSalesReps(
      { email: invite.email },
      { take: 1, select: ["id"] }
    )
    if (existingRep) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "You already have a sales account. Sign in to the sales portal instead",
        CODES.ALREADY_REP
      )
    }

    const recruiter = await service.retrieveSalesRep(invite.recruiter_sales_rep_id)
    const updated = await service.updateRepInvites({
      id: invite.id,
      status: "applied",
      applicant_name: input.name.trim(),
      applicant_phone: input.phone?.trim() || null,
      applicant_company: input.company?.trim() || null,
      requested_currency_code: input.requested_currency_code?.toLowerCase() || null,
      terms_accepted_at: now,
      applied_at: now,
    })

    return new StepResponse(
      { invite: updated, recruiter_name: recruiter.name },
      invite.id
    )
  },
  async (inviteId, { container }) => {
    if (!inviteId) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.updateRepInvites({
      id: inviteId,
      status: "invited",
      applicant_name: null,
      applicant_phone: null,
      applicant_company: null,
      requested_currency_code: null,
      terms_accepted_at: null,
      applied_at: null,
    })
  }
)
