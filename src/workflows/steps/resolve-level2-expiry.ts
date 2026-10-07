import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { monthsFrom } from "../../lib/invite"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"

/** When Level 2 stops for a recruit approved today: that many months on, or never (null). */
export const resolveLevel2ExpiryStep = createStep(
  "resolve-level2-expiry",
  async ({ months }: { months: number | null }, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )

    return new StepResponse(
      months ? monthsFrom(new Date(), months, service.getOptions().timezone) : null
    )
  }
)
