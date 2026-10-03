import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { deleteCommissionPayoutWorkflow } from "../../../../../workflows/delete-commission-payout"

/** Removes a payout recorded by mistake (soft delete). */
export async function DELETE(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  await deleteCommissionPayoutWorkflow(req.scope).run({
    input: { id: req.params.id },
  })

  res.json({ id: req.params.id, object: "commission_payout", deleted: true })
}
