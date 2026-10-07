import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { FX_BASE, FX_QUOTE } from "../../lib/fx"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"

export type AddFxRateStepInput = {
  /** "YYYY-MM-DD" */
  rate_date: string
  /** Forint per euro */
  rate: number
  created_by?: string | null
}

/** A rate entered by hand, for a day the ECB file is missing or unusable. */
export const addFxRateStep = createStep(
  "add-fx-rate",
  async (input: AddFxRateStepInput, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    if (!(input.rate > 0)) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "A rate must be above zero")
    }
    const [existing] = await service.listFxRates(
      {
        base_currency_code: FX_BASE,
        quote_currency_code: FX_QUOTE,
        rate_date: input.rate_date,
      },
      { take: 1, select: ["id"] }
    )
    if (existing) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `A rate for ${input.rate_date} already exists. Entries already earned keep the rate they were earned at`
      )
    }

    const created = await service.createFxRates({
      base_currency_code: FX_BASE,
      quote_currency_code: FX_QUOTE,
      rate_date: input.rate_date,
      rate: input.rate,
      source: "manual",
      created_by: input.created_by ?? null,
    })

    return new StepResponse(created, created.id)
  },
  async (id, { container }) => {
    if (!id) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.deleteFxRates(id)
  }
)
