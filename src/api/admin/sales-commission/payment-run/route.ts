import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { paymentRunRows } from "../../../../lib/payment-run"
import { SALES_COMMISSION_MODULE } from "../../../../modules/sales-commission"
import SalesCommissionModuleService from "../../../../modules/sales-commission/service"
import { loadEveryLine } from "../../../../utils/balances"
import { loadPeriodStatus } from "../../../../utils/period-status"
import { recordPaymentRunWorkflow } from "../../../../workflows/record-payment-run"
import { AdminRecordPaymentRunType } from "../validators"

const lowercaseKeys = (record: Record<string, number> = {}) =>
  Object.fromEntries(
    Object.entries(record).map(([key, value]) => [key.toLowerCase(), value])
  )

/**
 * Who is owed something now: one row per rep and currency with the amount
 * payable, what was paid ahead and has to be netted first, and whether the
 * amount is below the minimum payout.
 */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const service: SalesCommissionModuleService = req.scope.resolve(
    SALES_COMMISSION_MODULE
  )
  const options = service.getOptions()
  const minimums = lowercaseKeys(options.minimum_payout)

  const [{ data: reps }, { lines }, status] = await Promise.all([
    query.graph({ entity: "sales_rep", fields: ["id", "name", "email"] }),
    loadEveryLine(req.scope),
    loadPeriodStatus(req.scope),
  ])

  res.json({
    ...status,
    minimums,
    payout_day: options.payout_day ?? null,
    rows: paymentRunRows({
      reps,
      lines,
      approvedThrough: status.approved_through,
      minimums,
    }),
  })
}

/** Records the payouts of one payment run together, all or nothing. */
export async function POST(
  req: AuthenticatedMedusaRequest<AdminRecordPaymentRunType>,
  res: MedusaResponse
) {
  const { result } = await recordPaymentRunWorkflow(req.scope).run({
    input: { ...req.validatedBody, created_by: req.auth_context.actor_id },
  })

  res.json(result)
}
