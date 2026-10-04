import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { startOfLocalDay } from "../../lib/period"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"

/**
 * When a change to an assignment or referral takes effect: the start of
 * today in the plugin's timezone. Orders placed earlier today still count
 * for the new rep or rate; everything before today keeps the old one.
 */
export const resolveEffectiveFromStep = createStep(
  "resolve-effective-from",
  async (_: void, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )

    return new StepResponse(
      startOfLocalDay(new Date(), service.getOptions().timezone)
    )
  }
)
