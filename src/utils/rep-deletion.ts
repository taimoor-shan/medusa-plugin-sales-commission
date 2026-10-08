import { MedusaContainer } from "@medusajs/framework/types"
import { RepDeletionFacts, repDeletionBlockers } from "../lib/rep-deletion"
import { SALES_COMMISSION_MODULE } from "../modules/sales-commission"
import SalesCommissionModuleService from "../modules/sales-commission/service"
import { loadPendingLines } from "./pending"

/** The count from a `listAndCount…` call, whatever the rows' type */
const countOf = async (rows: Promise<unknown>): Promise<number> =>
  ((await rows) as [unknown[], number])[1]

/**
 * What a rep has on record, as far as deleting them is concerned. Counts only:
 * one row is enough to know, so nothing is read in full.
 */
export const loadRepDeletionFacts = async (
  container: MedusaContainer,
  repId: string,
  now = new Date()
): Promise<RepDeletionFacts> => {
  const service: SalesCommissionModuleService = container.resolve(
    SALES_COMMISSION_MODULE
  )

  const [
    earned,
    earnedFromClients,
    adjustments,
    payouts,
    clients,
    referrals,
    applications,
    pending,
  ] = await Promise.all([
    countOf(service.listAndCountCommissionEntries({ sales_rep_id: repId }, { take: 1 })),
    countOf(
      service.listAndCountCommissionEntries({ source_sales_rep_id: repId }, { take: 1 })
    ),
    countOf(
      service.listAndCountCommissionAdjustments({ sales_rep_id: repId }, { take: 1 })
    ),
    countOf(service.listAndCountCommissionPayouts({ sales_rep_id: repId }, { take: 1 })),
    service.listClientAssignments({ sales_rep_id: repId }),
    service.listRepReferrals({ referrer_sales_rep_id: repId }),
    countOf(
      service.listAndCountRepInvites(
        { recruiter_sales_rep_id: repId, status: "applied" },
        { take: 1 }
      )
    ),
    loadPendingLines(container, { salesRepId: repId }),
  ])

  // Still in force: not ended, and not run out. Ended ones are history
  const running = (row: {
    ends_at?: Date | string | null
    expires_at?: Date | string | null
  }) =>
    (!row.ends_at || new Date(row.ends_at) > now) &&
    (!row.expires_at || new Date(row.expires_at) > now)

  return {
    commission_entries: earned + earnedFromClients,
    adjustments,
    payouts,
    clients: clients.filter(running).length,
    recruits: referrals.filter(running).length,
    applications,
    unpaid_orders: new Set(pending.map((line) => line.order_id)).size,
  }
}

export const loadRepDeletionBlockers = async (
  container: MedusaContainer,
  repId: string
) => repDeletionBlockers(await loadRepDeletionFacts(container, repId))
