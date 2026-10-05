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
}

export const updateSalesRepStep = createStep(
  "update-sales-rep",
  async (input: UpdateSalesRepStepInput, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    const previous = await service.retrieveSalesRep(input.id)

    const data = { ...input }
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
    })
  }
)
