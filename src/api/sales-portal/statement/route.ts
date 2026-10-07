import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { portalPendingLines, portalStatementLines } from "../../../lib/portal-view"
import { allLines } from "../../../lib/report"
import { buildStatement } from "../../../lib/statement"
import {
  loadApprovedThrough,
  loadRepHistory,
} from "../../../utils/period-activity"
import { loadPendingLines } from "../../../utils/pending"
import { requestedPeriod } from "../../admin/sales-commission/helpers"
import { referredRepNames } from "../helpers"
import { portalRep } from "../middlewares"

/**
 * The month as a rep sees it: their orders by client, Level 2 per referred
 * rep, adjustments and payouts, each line with the balance after it, and the
 * totals with what was owed at the start and the end of the month. `pending`
 * lists what the rep's unpaid orders would earn if paid now.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { period } = requestedPeriod(req)
  const [history, approvedThrough, pending] = await Promise.all([
    loadRepHistory(req.scope, portalRep(req).id),
    loadApprovedThrough(req.scope),
    loadPendingLines(req.scope, { salesRepId: portalRep(req).id }),
  ])
  const statement = buildStatement({
    lines: allLines(history),
    period,
    approvedThrough,
  })

  const names = await referredRepNames(req.scope, [
    ...statement.lines,
    ...pending,
  ])

  res.json({
    period,
    approved: statement.approved,
    lines: portalStatementLines(statement.lines, names),
    totals: statement.totals,
    // Orders not paid yet, whatever month is shown: they earn nothing until paid
    pending: portalPendingLines(pending, names),
  })
}
