import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { reopenCommissionPeriodWorkflow } from "../../../../../workflows/reopen-commission-period"
import { loadPeriodStatus } from "../../../../../utils/period-status"

/** Undoes the latest approval, while no payout has been recorded since. */
export async function DELETE(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  await reopenCommissionPeriodWorkflow(req.scope).run({})

  res.json(await loadPeriodStatus(req.scope))
}
