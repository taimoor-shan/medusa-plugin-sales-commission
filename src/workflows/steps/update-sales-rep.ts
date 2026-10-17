import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"
import { assertEmailAvailable, normalizeEmail } from "./sales-rep-email"

export type UpdateSalesRepStepInput = {
  id: string
  name?: string
  email?: string
  phone?: string | null
  notes?: string | null
  is_active?: boolean
  payout_currency_code?: string | null
  default_client_rate?: number | null
}

export const updateSalesRepStep = createStep(
  "update-sales-rep",
  async (input: UpdateSalesRepStepInput, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    const previous = await service.retrieveSalesRep(input.id)

    const data = { ...input }
    if (data.payout_currency_code) {
      data.payout_currency_code = data.payout_currency_code.toLowerCase()
    }
    if (data.name !== undefined) {
      data.name = data.name.trim()
    }
    if (data.email !== undefined) {
      data.email = normalizeEmail(data.email)
      await assertEmailAvailable(service, data.email, input.id)
    }

    const salesRep = await service.updateSalesReps(data)

    return new StepResponse(salesRep, previous)
  },
  async (previous, { container }) => {
    if (!previous) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.updateSalesReps({
      id: previous.id,
      name: previous.name,
      email: previous.email,
      phone: previous.phone,
      notes: previous.notes,
      is_active: previous.is_active,
      payout_currency_code: previous.payout_currency_code,
      default_client_rate: previous.default_client_rate,
    })
  }
)
