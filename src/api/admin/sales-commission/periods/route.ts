import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { approveCommissionPeriodsWorkflow } from "../../../../workflows/approve-commission-periods"
import { loadPeriodStatus } from "../../../../utils/period-status"
import { AdminApproveCommissionPeriodsType } from "../validators"

/** Which months are approved, and which finished months still wait for it. */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  res.json(await loadPeriodStatus(req.scope))
}

/** Approves every month up to and including `through`, making it payable. */
export async function POST(
  req: AuthenticatedMedusaRequest<AdminApproveCommissionPeriodsType>,
  res: MedusaResponse
) {
  await approveCommissionPeriodsWorkflow(req.scope).run({
    input: {
      through: req.validatedBody.through,
      approved_by: req.auth_context.actor_id,
    },
  })

  res.json(await loadPeriodStatus(req.scope))
}
