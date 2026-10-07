import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import {
  crossRate,
  FX_BASE,
  FX_QUOTE,
  parseEcbRates,
  rateInForce,
} from "../lib/fx"
import { toLocalDate } from "../lib/period"
import { SALES_COMMISSION_MODULE } from "../modules/sales-commission"
import SalesCommissionModuleService from "../modules/sales-commission/service"

export const ECB_DAILY_URL =
  "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml"
export const ECB_90_DAYS_URL =
  "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist-90d.xml"

const pair = { base_currency_code: FX_BASE, quote_currency_code: FX_QUOTE }

/**
 * Downloads an ECB rate file and stores the days we don't have yet; days we
 * have are left alone, including rates entered by hand. Returns how many days
 * were added.
 */
export const fetchEcbRates = async (
  container: MedusaContainer,
  url = ECB_90_DAYS_URL
): Promise<number> => {
  const service: SalesCommissionModuleService = container.resolve(
    SALES_COMMISSION_MODULE
  )
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000) })
  if (!response.ok) {
    throw new Error(`The ECB answered ${response.status}`)
  }
  const days = parseEcbRates(await response.text())
  if (!days.length) {
    throw new Error("The ECB file had no HUF rates")
  }

  const known = await service.listFxRates(
    { ...pair, rate_date: days.map((day) => day.rate_date) },
    { select: ["rate_date"] }
  )
  const have = new Set(known.map((row) => row.rate_date))
  const fresh = days.filter((day) => !have.has(day.rate_date))
  if (fresh.length) {
    await service.createFxRates(
      fresh.map((day) => ({ ...pair, ...day, source: "ecb" }))
    )
  }

  return fresh.length
}

export type ResolvedFxRate = {
  /** Units of `to` per unit of `from` */
  rate: number
  rate_date: string
  source: string
}

/**
 * The rate to convert `from` into `to` for the day `at` falls on, in the
 * plugin's time zone: the stored rate of that day, else the last one before
 * it. When none is recent enough, the missing days are fetched from the ECB
 * (unless `fx_auto_fetch` is off). Nothing is guessed: with no rate this
 * throws, and the caller retries later.
 */
export const resolveFxRate = async (
  container: MedusaContainer,
  { from, to, at }: { from: string; to: string; at: Date }
): Promise<ResolvedFxRate | null> => {
  if (from.toLowerCase() === to.toLowerCase()) {
    return null
  }
  const service: SalesCommissionModuleService = container.resolve(
    SALES_COMMISSION_MODULE
  )
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const { timezone, fx_auto_fetch } = service.getOptions()
  const date = toLocalDate(at, timezone)

  const load = async () =>
    rateInForce(
      await service.listFxRates(
        { ...pair, rate_date: { $lte: date } },
        { order: { rate_date: "DESC" }, take: 10 }
      ),
      date
    )

  let row = await load()
  if (!row && fx_auto_fetch !== false) {
    try {
      await fetchEcbRates(container)
    } catch (error) {
      logger.warn(
        `[sales-commission] Could not fetch exchange rates: ${(error as Error).message}`
      )
    }
    row = await load()
  }
  if (!row) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `There is no EUR/HUF exchange rate for ${date}. Add one by hand, or try again once the ECB has published`
    )
  }

  return {
    rate: crossRate({ from, to, eurRate: row.rate }),
    rate_date: row.rate_date,
    source: row.source,
  }
}
