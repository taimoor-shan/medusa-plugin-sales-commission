import { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { InviteStatus, inviteState } from "../lib/invite"
import { classifyExistingLogin } from "../lib/portal-login"
import { SALES_COMMISSION_MODULE } from "../modules/sales-commission"
import SalesCommissionModuleService from "../modules/sales-commission/service"
import { linkedRepExists } from "./portal-login"

type InviteRecord = {
  id: string
  recruiter_sales_rep_id: string
  email: string
  name: string
  note: string | null
  status: InviteStatus
  expires_at: Date | string
  created_at: Date | string
  applicant_name: string | null
  applicant_phone: string | null
  applicant_company: string | null
  requested_currency_code: string | null
  terms_accepted_at: Date | string | null
  applied_at: Date | string | null
  decided_at: Date | string | null
  decision_reason: string | null
  sales_rep_id: string | null
}

const iso = (value: Date | string | null) =>
  value ? new Date(value).toISOString() : null

/** An application as the owner sees it. Built field by field: the link's hash stays inside. */
export const adminApplicationView = (
  invite: InviteRecord,
  recruiter: { id: string; name: string } | undefined
) => ({
  id: invite.id,
  status: invite.status,
  /** An invite nobody has answered whose link has run out */
  expired: inviteState(invite, new Date()) === "expired",
  name: invite.applicant_name ?? invite.name,
  email: invite.email,
  phone: invite.applicant_phone,
  company: invite.applicant_company,
  requested_currency_code: invite.requested_currency_code,
  note: invite.note,
  invited_at: iso(invite.created_at)!,
  expires_at: iso(invite.expires_at)!,
  applied_at: iso(invite.applied_at),
  terms_accepted_at: iso(invite.terms_accepted_at),
  decided_at: iso(invite.decided_at),
  decision_reason: invite.decision_reason,
  sales_rep_id: invite.sales_rep_id,
  recruiter: recruiter ? { id: recruiter.id, name: recruiter.name } : null,
})

/**
 * What would make approving this application fail, in words for the owner, so
 * they are told before they press the button: an inactive recruiter, an email
 * that already belongs to a rep, or a login on the shop that is linked to
 * something else (such as a customer account).
 */
export const approvalBlockers = async (
  container: MedusaContainer,
  invite: { status: InviteStatus; email: string },
  recruiter: { name: string; is_active: boolean } | undefined
): Promise<string[]> => {
  if (invite.status !== "applied") {
    return []
  }
  const service: SalesCommissionModuleService = container.resolve(
    SALES_COMMISSION_MODULE
  )
  const blockers: string[] = []

  if (!recruiter?.is_active) {
    blockers.push(
      `${recruiter?.name ?? "The recruiter"} is inactive. Reactivate them first, or decline this application.`
    )
  }

  const [existingRep] = await service.listSalesReps(
    { email: invite.email },
    { take: 1, select: ["id"] }
  )
  if (existingRep) {
    blockers.push("A sales rep with this email already exists.")
  }

  const [login] = await container
    .resolve(Modules.AUTH)
    .listAuthIdentities(
      { provider_identities: { provider: "emailpass", entity_id: invite.email } },
      { take: 1 }
    )
  if (login) {
    const kind = classifyExistingLogin(
      login.app_metadata,
      "",
      await linkedRepExists(service, login.app_metadata, "")
    )
    if (kind === "in_use" || kind === "other_rep") {
      blockers.push(
        "This email already has a login on the shop that is linked to another account, such as a customer account, so it can't become a sales portal login. Decline and ask the candidate for a different email."
      )
    }
  }

  return blockers
}
