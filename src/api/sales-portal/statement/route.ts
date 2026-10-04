import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { portalStatementLines } from "../../../lib/portal-view"
import { statementLines, summarize } from "../../../lib/report"
import { loadPeriodActivity } from "../../../utils/period-activity"
import { requestedPeriod } from "../../admin/sales-commission/helpers"
import { referredRepNames } from "../helpers"
import { portalRep } from "../middlewares"

/**
 * The month as a rep sees it: their orders by client, Level 2 per referred
 * rep, adjustments and payouts, with totals.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { period } = requestedPeriod(req)
  const activity = await loadPeriodActivity(req.scope, {
    period,
    salesRepId: portalRep(req).id,
  })
  const lines = statementLines({ period, ...activity })

  res.json({
    period,
    lines: portalStatementLines(lines, await referredRepNames(req.scope, lines)),
    totals: summarize(lines),
  })
}
