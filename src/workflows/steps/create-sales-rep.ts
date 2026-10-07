import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"
import { assertEmailAvailable, normalizeEmail } from "./sales-rep-email"

export type CreateSalesRepStepInput = {
  name: string
  email: string
  phone?: string | null
  notes?: string | null
  payout_currency_code?: string | null
}

export const createSalesRepStep = createStep(
  "create-sales-rep",
  async (input: CreateSalesRepStepInput, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    const email = normalizeEmail(input.email)
    await assertEmailAvailable(service, email)

    const salesRep = await service.createSalesReps({
      ...input,
      name: input.name.trim(),
      email,
      payout_currency_code: input.payout_currency_code?.toLowerCase() ?? null,
    })

    return new StepResponse(salesRep, salesRep.id)
  },
  async (salesRepId, { container }) => {
    if (!salesRepId) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.deleteSalesReps(salesRepId)
  }
)
