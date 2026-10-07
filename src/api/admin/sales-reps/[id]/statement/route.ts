import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import { statementCsv } from "../../../../../lib/export"
import { allLines } from "../../../../../lib/report"
import { buildStatement } from "../../../../../lib/statement"
import {
  loadApprovedThrough,
  loadRepHistory,
} from "../../../../../utils/period-activity"
import {
  requestedPeriod,
  sendCsv,
  slug,
  wantsCsv,
} from "../../../sales-commission/helpers"

/**
 * A rep's month: lines with the running balance carried from earlier months,
 * and the totals with what was owed at the start and the end of the month.
 */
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
    fields: ["id", "name", "email", "payout_currency_code"],
    filters: { id: req.params.id },
  })
  if (!salesRep) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Sales rep ${req.params.id} was not found`
    )
  }

  const [history, approvedThrough] = await Promise.all([
    loadRepHistory(req.scope, salesRep.id),
    loadApprovedThrough(req.scope),
  ])
  const statement = buildStatement({
    lines: allLines(history),
    period,
    approvedThrough,
  })

  if (wantsCsv(req)) {
    return sendCsv(
      res,
      `commission-statement-${slug(salesRep.name)}-${period}.csv`,
      statementCsv({ lines: statement.lines, totals: statement.totals, timezone })
    )
  }

  res.json({ ...statement, sales_rep: salesRep })
}
