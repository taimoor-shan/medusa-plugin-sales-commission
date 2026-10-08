import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"

/**
 * Deletes the rep. The row is kept with a deletion date, like every other
 * deleted record in Medusa: it drops out of every list and the rep's email can
 * be used again, because the email's uniqueness only covers rows not deleted.
 */
export const softDeleteSalesRepStep = createStep(
  "soft-delete-sales-rep",
  async (input: { id: string }, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.softDeleteSalesReps([input.id])

    return new StepResponse({ id: input.id }, input.id)
  },
  async (id, { container }) => {
    if (!id) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.restoreSalesReps([id])
  }
)
