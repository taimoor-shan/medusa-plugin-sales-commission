import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { toPeriod } from "../../lib/period"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"

export type VoidReason = "order_canceled" | "order_refunded"

export type VoidOrderCommissionStepInput = {
  order_id: string
  reason: VoidReason
  voided_at: Date
}

/**
 * Marks the order's live entries void. They stay on record; the report
 * reverses them in the month of the void if that is a later month.
 */
export const voidOrderCommissionStep = createStep(
  "void-order-commission",
  async (input: VoidOrderCommissionStepInput, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    const live = await service.listCommissionEntries({
      order_id: input.order_id,
      voided_at: null,
    })
    if (!live.length) {
      return new StepResponse([], [] as string[])
    }

    const voidPeriod = toPeriod(input.voided_at, service.getOptions().timezone)
    const voided = await service.updateCommissionEntries(
      live.map((entry) => ({
        id: entry.id,
        voided_at: input.voided_at,
        void_period: voidPeriod,
        void_reason: input.reason,
      }))
    )

    return new StepResponse(
      voided,
      live.map((entry) => entry.id)
    )
  },
  async (entryIds, { container }) => {
    if (!entryIds?.length) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.updateCommissionEntries(
      entryIds.map((id) => ({
        id,
        voided_at: null,
        void_period: null,
        void_reason: null,
      }))
    )
  }
)
