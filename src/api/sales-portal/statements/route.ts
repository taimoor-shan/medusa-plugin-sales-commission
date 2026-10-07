import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { allLines, monthSummary } from "../../../lib/report"
import {
  loadApprovedThrough,
  loadRepHistory,
} from "../../../utils/period-activity"
import { portalRep } from "../middlewares"
import { PortalPageParamsType } from "../validators"

/** Every month with activity, newest first, with its totals per currency. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { limit, offset } = req.validatedQuery as PortalPageParamsType
  const [history, approvedThrough] = await Promise.all([
    loadRepHistory(req.scope, portalRep(req).id),
    loadApprovedThrough(req.scope),
  ])
  const lines = allLines(history)

  const statements = [...new Set(lines.map((line) => line.period))]
    .sort()
    .reverse()
    .map((period) => ({
      period,
      approved: approvedThrough !== null && period <= approvedThrough,
      totals: monthSummary(lines, period),
    }))

  res.json({
    statements: statements.slice(offset, offset + limit),
    count: statements.length,
    offset,
    limit,
  })
}
