import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"

/** Soft-deletes a payout recorded by mistake; the row stays in the database. */
export const deleteCommissionPayoutStep = createStep(
  "delete-commission-payout",
  async ({ id }: { id: string }, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.retrieveCommissionPayout(id)
    await service.softDeleteCommissionPayouts(id)

    return new StepResponse(id, id)
  },
  async (payoutId, { container }) => {
    if (!payoutId) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.restoreCommissionPayouts(payoutId)
  }
)
