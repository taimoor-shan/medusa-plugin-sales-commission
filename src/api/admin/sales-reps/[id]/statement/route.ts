import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import { statementCsv } from "../../../../../lib/export"
import { statementLines, summarize } from "../../../../../lib/report"
import { loadPeriodActivity } from "../../../../../utils/period-activity"
import {
  requestedPeriod,
  sendCsv,
  slug,
  wantsCsv,
} from "../../../sales-commission/helpers"

/** A rep's month: commission lines, reversals, adjustments, payouts, totals. */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { period, timezone } = requestedPeriod(req)

  const {
    data: [salesRep],
  } = await query.graph({
    entity: "sales_rep",
    fields: ["id", "name", "email"],
    filters: { id: req.params.id },
  })
  if (!salesRep) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Sales rep ${req.params.id} was not found`
    )
  }

  const activity = await loadPeriodActivity(req.scope, {
    period,
    salesRepId: salesRep.id,
  })
  const lines = statementLines({ period, ...activity })
  const totals = summarize(lines)

  if (wantsCsv(req)) {
    return sendCsv(
      res,
      `commission-statement-${slug(salesRep.name)}-${period}.csv`,
      statementCsv({ lines, totals, timezone })
    )
  }

  res.json({ period, sales_rep: salesRep, lines, totals })
}
