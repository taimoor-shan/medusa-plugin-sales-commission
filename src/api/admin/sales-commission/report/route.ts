import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { reportCsv } from "../../../../lib/export"
import { buildReport } from "../../../../lib/report"
import {
  loadAllHistory,
  loadApprovedThrough,
} from "../../../../utils/period-activity"
import { requestedPeriod, sendCsv, wantsCsv } from "../helpers"

/**
 * Every rep's month per currency: what was owed at the start, what the month
 * earned, what was paid, and what is owed at the end.
 */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { period } = requestedPeriod(req)

  const [{ data: reps }, history, approvedThrough] = await Promise.all([
    query.graph({
      entity: "sales_rep",
      fields: ["id", "name", "email"],
    }),
    loadAllHistory(req.scope),
    loadApprovedThrough(req.scope),
  ])
  const rows = buildReport({ period, reps, ...history })

  if (wantsCsv(req)) {
    return sendCsv(
      res,
      `commission-report-${period}.csv`,
      reportCsv({ period, rows })
    )
  }

  res.json({
    period,
    approved: approvedThrough !== null && period <= approvedThrough,
    approved_through: approvedThrough,
    rows,
  })
}
