import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { isPeriod } from "../../lib/period"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"

export type CreateCommissionAdjustmentStepInput = {
  sales_rep_id: string
  currency_code: string
  amount: number
  period: string
  reason: string
  order_id?: string | null
  created_by?: string | null
}

const invalid = (message: string) =>
  new MedusaError(MedusaError.Types.INVALID_DATA, message)

/** Adjustments are append-only: a mistake is fixed with a reversing one. */
export const createCommissionAdjustmentStep = createStep(
  "create-commission-adjustment",
  async (input: CreateCommissionAdjustmentStepInput, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.retrieveSalesRep(input.sales_rep_id)

    const reason = input.reason.trim()
    if (!reason) {
      throw invalid("An adjustment needs a reason")
    }
    if (!input.amount) {
      throw invalid("An adjustment can't be zero")
    }
    if (!isPeriod(input.period)) {
      throw invalid(`${input.period} is not a month (YYYY-MM)`)
    }

    const adjustment = await service.createCommissionAdjustments({
      ...input,
      currency_code: input.currency_code.toLowerCase(),
      reason,
      order_id: input.order_id ?? null,
      created_by: input.created_by ?? null,
    })

    return new StepResponse(adjustment, adjustment.id)
  },
  async (adjustmentId, { container }) => {
    if (!adjustmentId) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.deleteCommissionAdjustments(adjustmentId)
  }
)
