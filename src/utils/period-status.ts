import { MedusaContainer } from "@medusajs/framework/types"
import { latestApproved } from "../lib/approval"
import { nextPeriod, periodsBetween, previousPeriod, toPeriod } from "../lib/period"
import { SALES_COMMISSION_MODULE } from "../modules/sales-commission"
import SalesCommissionModuleService from "../modules/sales-commission/service"

/** The earliest month with any commission, adjustment or payout, or null. */
export const firstActivityPeriod = async (
  service: SalesCommissionModuleService
): Promise<string | null> => {
  const earliest = { select: ["period"], order: { period: "ASC" }, take: 1 }
  const periods = (
    await Promise.all([
      service.listCommissionEntries({}, earliest),
      service.listCommissionAdjustments({}, earliest),
      service.listCommissionPayouts({}, earliest),
    ])
  )
    .flat()
    .map((row) => row.period as string)
    .sort()

  return periods[0] ?? null
}

export type PeriodStatus = {
  /** The latest approved month; everything earned up to it is payable */
  approved_through: string | null
  approvals: { period: string; approved_at: Date; approved_by: string | null }[]
  /** The month in progress. It can't be approved until it is over */
  current_period: string
  /** Months that are over and not approved yet, oldest first */
  closed_unapproved: string[]
}

export const loadPeriodStatus = async (
  container: MedusaContainer
): Promise<PeriodStatus> => {
  const service: SalesCommissionModuleService = container.resolve(
    SALES_COMMISSION_MODULE
  )
  const approvals = (
    await service.listPeriodApprovals(
      {},
      { select: ["period", "approved_at", "approved_by"], order: { period: "ASC" } }
    )
  ).map((row) => ({
    period: row.period,
    approved_at: row.approved_at,
    approved_by: row.approved_by ?? null,
  }))
  const approvedThrough = latestApproved(approvals.map((row) => row.period))
  const currentPeriod = toPeriod(new Date(), service.getOptions().timezone)

  const from = approvedThrough
    ? nextPeriod(approvedThrough)
    : await firstActivityPeriod(service)

  return {
    approved_through: approvedThrough,
    approvals,
    current_period: currentPeriod,
    closed_unapproved: from
      ? periodsBetween(from, previousPeriod(currentPeriod))
      : [],
  }
}
