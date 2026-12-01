import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"
import {
  applyCardUpdate,
  CardUpdate,
  restoreCard,
} from "../../utils/business-cards"

export type UpdateSalesRepCardStepInput = CardUpdate

export const updateSalesRepCardStep = createStep(
  "update-sales-rep-card",
  async (input: UpdateSalesRepCardStepInput, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    const previous = await applyCardUpdate(service, input)

    return new StepResponse(previous, previous)
  },
  async (previous, { container }) => {
    if (!previous) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await restoreCard(service, previous)
  }
)
