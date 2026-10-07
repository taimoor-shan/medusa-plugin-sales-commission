import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { nextRunDate } from "../../../lib/payout-day"
import { pendingTotals } from "../../../lib/pending"
import { toPeriod } from "../../../lib/period"
import { SALES_COMMISSION_MODULE } from "../../../modules/sales-commission"
import SalesCommissionModuleService from "../../../modules/sales-commission/service"
import { loadRepBalances } from "../../../utils/balances"
import { loadPendingLines } from "../../../utils/pending"
import { portalRep } from "../middlewares"

/**
 * What the rep is owed, per currency: what can be paid now, what is earned
 * but not yet payable, what was paid ahead, and what was paid this year. Also
 * what the rep's unpaid orders would earn if paid now, and the day the owner
 * usually pays next, when one is set.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service: SalesCommissionModuleService = req.scope.resolve(
    SALES_COMMISSION_MODULE
  )
  const { timezone, payout_day } = service.getOptions()
  const now = new Date()

  const [{ approved_through, balances, paid_this_year }, pending] =
    await Promise.all([
      loadRepBalances(req.scope, portalRep(req).id, {
        year: toPeriod(now, timezone).slice(0, 4),
      }),
      loadPendingLines(req.scope, { salesRepId: portalRep(req).id }),
    ])

  res.json({
    approved_through,
    balances,
    paid_this_year,
    pending: pendingTotals(pending),
    next_run: payout_day
      ? nextRunDate({ now, payoutDay: payout_day, timezone })
      : null,
  })
}
