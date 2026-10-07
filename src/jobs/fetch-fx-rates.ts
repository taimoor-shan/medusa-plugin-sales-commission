import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { SALES_COMMISSION_MODULE } from "../modules/sales-commission"
import SalesCommissionModuleService from "../modules/sales-commission/service"
import { fetchEcbRates } from "../utils/fx"

/**
 * Stores the ECB's euro-forint reference rates after it publishes them on
 * working days. The file covers 90 days, so a day missed by an earlier
 * failure is filled in as well.
 */
export default async function fetchFxRatesJob(container: MedusaContainer) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const service: SalesCommissionModuleService = container.resolve(
    SALES_COMMISSION_MODULE
  )
  if (service.getOptions().fx_auto_fetch === false) {
    return
  }

  try {
    const added = await fetchEcbRates(container)
    logger.info(`[sales-commission] Exchange rates: ${added} new days from the ECB`)
  } catch (error) {
    logger.error(
      `[sales-commission] Fetching exchange rates failed: ${(error as Error).message}`
    )
  }
}

export const config = {
  name: "fetch-sales-commission-fx-rates",
  // After the ECB's afternoon publication, on working days
  schedule: "0 17 * * 1-5",
}
