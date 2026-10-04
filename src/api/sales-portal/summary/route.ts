import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { statementLines, summarize } from "../../../lib/report"
import { loadPeriodActivity } from "../../../utils/period-activity"
import { requestedPeriod } from "../../admin/sales-commission/helpers"
import { portalRep } from "../middlewares"

/** The month's totals per currency: direct, Level 2, adjustments, total, paid. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { period } = requestedPeriod(req)
  const activity = await loadPeriodActivity(req.scope, {
    period,
    salesRepId: portalRep(req).id,
  })

  res.json({ period, totals: summarize(statementLines({ period, ...activity })) })
}
