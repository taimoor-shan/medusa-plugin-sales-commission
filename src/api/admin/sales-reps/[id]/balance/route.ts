import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { toPeriod } from "../../../../../lib/period"
import { pendingTotals } from "../../../../../lib/pending"
import { SALES_COMMISSION_MODULE } from "../../../../../modules/sales-commission"
import SalesCommissionModuleService from "../../../../../modules/sales-commission/service"
import { loadRepBalances } from "../../../../../utils/balances"
import { loadPendingLines } from "../../../../../utils/pending"

/**
 * What a rep is owed across every month, per currency: what can be paid now,
 * what is earned but not yet payable, what was paid ahead, and what was paid
 * this year. `pending` is what the rep's unpaid orders would earn if paid now.
 */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const service: SalesCommissionModuleService = req.scope.resolve(
    SALES_COMMISSION_MODULE
  )
  await service.retrieveSalesRep(req.params.id)

  const year = toPeriod(new Date(), service.getOptions().timezone).slice(0, 4)
  const [{ approved_through, balances, paid_this_year }, pending] =
    await Promise.all([
      loadRepBalances(req.scope, req.params.id, { year }),
      loadPendingLines(req.scope, { salesRepId: req.params.id }),
    ])

  res.json({
    approved_through,
    balances,
    paid_this_year,
    pending: pendingTotals(pending),
  })
}
