import { MedusaContainer } from "@medusajs/framework/types"
import { inviteState } from "../lib/invite"
import { toPeriod } from "../lib/period"
import { PortalRecruit, portalRecruits } from "../lib/recruits"
import { allLines } from "../lib/report"
import { SALES_COMMISSION_MODULE } from "../modules/sales-commission"
import SalesCommissionModuleService from "../modules/sales-commission/service"
import { recruitingSettings } from "./invites"
import { loadRepHistory } from "./period-activity"

export type RecruitLimits = {
  /** Invites waiting for an answer, counted against the limit */
  open_invites: number
  max_open_invites: number
  invite_days: number
}

/** A rep's invites and recruits as the portal lists them, with the invite limits. */
export const loadPortalRecruits = async (
  container: MedusaContainer,
  recruiterId: string
): Promise<{ recruits: PortalRecruit[]; limits: RecruitLimits }> => {
  const service: SalesCommissionModuleService = container.resolve(
    SALES_COMMISSION_MODULE
  )
  const now = new Date()
  const settings = recruitingSettings(service)

  const invites = await service.listRepInvites({
    recruiter_sales_rep_id: recruiterId,
  })
  const repIds = invites
    .map((invite) => invite.sales_rep_id)
    .filter((id): id is string => !!id)

  const [reps, referrals, history] = await Promise.all([
    repIds.length
      ? service.listSalesReps({ id: repIds }, { select: ["id", "is_active"] })
      : [],
    repIds.length
      ? service.listRepReferrals({
          referrer_sales_rep_id: recruiterId,
          referred_sales_rep_id: repIds,
          ends_at: null,
        })
      : [],
    repIds.length
      ? loadRepHistory(container, recruiterId)
      : { entries: [], adjustments: [], payouts: [] },
  ])

  return {
    recruits: portalRecruits({
      recruiterId,
      invites,
      reps,
      referrals,
      lines: allLines(history),
      period: toPeriod(now, service.getOptions().timezone),
      now,
    }),
    limits: {
      open_invites: invites.filter(
        (invite) =>
          (invite.status === "invited" || invite.status === "applied") &&
          inviteState(invite, now) !== "expired"
      ).length,
      max_open_invites: settings.max_open_invites,
      invite_days: settings.invite_days,
    },
  }
}
