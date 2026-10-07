import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { allLines, monthSummary } from "../../../lib/report"
import { loadRepHistory } from "../../../utils/period-activity"
import { requestedPeriod } from "../../admin/sales-commission/helpers"
import { portalRep } from "../middlewares"

/** The month's totals per currency: direct, Level 2, adjustments, earned, paid, balance. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { period } = requestedPeriod(req)
  const history = await loadRepHistory(req.scope, portalRep(req).id)

  res.json({ period, totals: monthSummary(allLines(history), period) })
}
