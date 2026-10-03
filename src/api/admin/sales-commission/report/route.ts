import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { reportCsv } from "../../../../lib/export"
import { buildReport } from "../../../../lib/report"
import { loadPeriodActivity } from "../../../../utils/period-activity"
import { requestedPeriod, sendCsv, wantsCsv } from "../helpers"

/** Every rep's totals for a month, per currency. */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { period } = requestedPeriod(req)

  const [{ data: reps }, activity] = await Promise.all([
    query.graph({
      entity: "sales_rep",
      fields: ["id", "name", "email"],
    }),
    loadPeriodActivity(req.scope, { period }),
  ])
  const rows = buildReport({ period, reps, ...activity })

  if (wantsCsv(req)) {
    return sendCsv(
      res,
      `commission-report-${period}.csv`,
      reportCsv({ period, rows })
    )
  }

  res.json({ period, rows })
}
