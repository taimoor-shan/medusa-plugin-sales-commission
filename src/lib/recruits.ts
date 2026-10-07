import { BigNumberInput } from "@medusajs/framework/types"
import { MathBN } from "@medusajs/framework/utils"
import { InviteStatus, inviteState } from "./invite"
import { roundMoney } from "./money"
import { StatementLine } from "./report"

export type RecruitStatus =
  | "active"
  | "pending_approval"
  | "invited"
  | "expired"
  | "inactive"
  | "declined"

export type RecruitInvite = {
  id: string
  name: string
  email: string
  note: string | null
  status: InviteStatus
  expires_at: Date | string
  created_at: Date | string
  /** The name the candidate gave when applying */
  applicant_name: string | null
  /** The rep created when the application was approved */
  sales_rep_id: string | null
}

export type RecruitRep = { id: string; is_active: boolean }

export type RecruitReferral = {
  referrer_sales_rep_id: string
  referred_sales_rep_id: string
  level2_rate: BigNumberInput
  ends_at: Date | string | null
  expires_at: Date | string | null
}

type Money = { currency_code: string; amount: number }

/**
 * What a recruiter may see of someone they invited: who, how far along, and
 * what Level 2 earns. Built field by field, so nothing else a candidate gave
 * (phone, company, tax number) or the owner decided (reason for declining)
 * can reach the recruiter, and never the recruit's clients.
 */
export type PortalRecruit = {
  id: string
  name: string
  email: string
  status: RecruitStatus
  invited_at: string
  /** When the invite link stops working; only while it is waiting to be used */
  expires_at: string | null
  /** The recruiter's own note to the owner */
  note: string | null
  level2_rate: number | null
  level2_until: string | null
  level2_this_month: Money[]
  level2_total: Money[]
}

/** Active recruits first, then those waiting on the owner, then open invites. */
const STATUS_ORDER: Record<RecruitStatus, number> = {
  active: 0,
  pending_approval: 1,
  invited: 2,
  expired: 3,
  inactive: 4,
  declined: 5,
}

const isLevel2 = (line: StatementLine) =>
  line.kind === "level2" ||
  (line.kind === "reversal" && line.entry_type === "level2")

const sumPerCurrency = (lines: StatementLine[]): Money[] => {
  const totals = new Map<string, number>()
  for (const line of lines) {
    totals.set(
      line.currency_code,
      MathBN.sum(totals.get(line.currency_code) ?? 0, line.amount).toNumber()
    )
  }

  return [...totals.entries()]
    .map(([currency_code, amount]) => ({
      currency_code,
      amount: roundMoney(amount, currency_code),
    }))
    .sort((a, b) => a.currency_code.localeCompare(b.currency_code))
}

const statusOf = (
  invite: RecruitInvite,
  rep: RecruitRep | undefined,
  now: Date
): RecruitStatus | null => {
  const state = inviteState(invite, now)
  switch (state) {
    case "invited":
    case "expired":
      return state
    case "applied":
      return "pending_approval"
    case "approved":
      return rep?.is_active ? "active" : "inactive"
    case "declined":
      return "declined"
    default:
      // A canceled invite is not a recruit
      return null
  }
}

/**
 * The recruiter's invites as the portal lists them. `lines` are the
 * recruiter's own statement lines; the Level 2 ones are summed per recruit.
 */
export const portalRecruits = ({
  recruiterId,
  invites,
  reps,
  referrals,
  lines,
  period,
  now,
}: {
  recruiterId: string
  invites: RecruitInvite[]
  reps: RecruitRep[]
  referrals: RecruitReferral[]
  lines: StatementLine[]
  period: string
  now: Date
}): PortalRecruit[] => {
  const repById = new Map(reps.map((rep) => [rep.id, rep]))
  const level2 = lines.filter(isLevel2)

  const recruits = invites.flatMap((invite): PortalRecruit[] => {
    const rep = invite.sales_rep_id ? repById.get(invite.sales_rep_id) : undefined
    const status = statusOf(invite, rep, now)
    if (!status) {
      return []
    }

    const own = invite.sales_rep_id
      ? level2.filter((line) => line.source_sales_rep_id === invite.sales_rep_id)
      : []
    const referral = invite.sales_rep_id
      ? referrals.find(
          (row) =>
            row.referrer_sales_rep_id === recruiterId &&
            row.referred_sales_rep_id === invite.sales_rep_id &&
            row.ends_at === null
        )
      : undefined

    return [
      {
        id: invite.id,
        name: invite.applicant_name?.trim() || invite.name,
        email: invite.email,
        status,
        invited_at: new Date(invite.created_at).toISOString(),
        expires_at:
          status === "invited" || status === "expired"
            ? new Date(invite.expires_at).toISOString()
            : null,
        note: invite.note,
        level2_rate: referral
          ? MathBN.convert(referral.level2_rate).toNumber()
          : null,
        level2_until: referral?.expires_at
          ? new Date(referral.expires_at).toISOString()
          : null,
        level2_this_month: sumPerCurrency(own.filter((line) => line.period === period)),
        level2_total: sumPerCurrency(own),
      },
    ]
  })

  return recruits.sort(
    (a, b) =>
      STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
      b.invited_at.localeCompare(a.invited_at)
  )
}
