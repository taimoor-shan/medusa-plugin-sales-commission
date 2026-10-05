import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { statementLines, summarize } from "../../../lib/report"
import { loadRepHistory } from "../../../utils/period-activity"
import { portalRep } from "../middlewares"
import { PortalPageParamsType } from "../validators"

/** Every month with activity, newest first, with its totals per currency. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { limit, offset } = req.validatedQuery as PortalPageParamsType
  const history = await loadRepHistory(req.scope, portalRep(req).id)

  const periods = new Set<string>()
  for (const entry of history.entries) {
    periods.add(entry.period)
    if (entry.void_period) {
      periods.add(entry.void_period)
    }
  }
  for (const item of [...history.adjustments, ...history.payouts]) {
    periods.add(item.period)
  }

  const statements = [...periods]
    .sort()
    .reverse()
    .map((period) => ({
      period,
      totals: summarize(statementLines({ period, ...history })),
    }))
    .filter((statement) => statement.totals.length)

  res.json({
    statements: statements.slice(offset, offset + limit),
    count: statements.length,
    offset,
    limit,
  })
}
