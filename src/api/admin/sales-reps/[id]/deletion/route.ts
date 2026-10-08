import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { SALES_COMMISSION_MODULE } from "../../../../../modules/sales-commission"
import SalesCommissionModuleService from "../../../../../modules/sales-commission/service"
import { loadRepDeletionBlockers } from "../../../../../utils/rep-deletion"

/**
 * Whether the rep can be deleted, and if not, everything that is in the way.
 * `DELETE /admin/sales-reps/:id` checks the same and refuses with it.
 */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const service: SalesCommissionModuleService = req.scope.resolve(
    SALES_COMMISSION_MODULE
  )

  const [rep] = await service.listSalesReps(
    { id: req.params.id },
    { take: 1, select: ["id"] }
  )
  if (!rep) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Sales rep ${req.params.id} was not found`
    )
  }

  const blockers = await loadRepDeletionBlockers(req.scope, rep.id)

  res.json({ can_delete: blockers.length === 0, blockers })
}
