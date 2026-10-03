import { BigNumberInput } from "@medusajs/framework/types"
import { MathBN } from "@medusajs/framework/utils"

/**
 * ISO-4217 currencies shown without minor units. Mirrors the backend's
 * formatting helper (infiniytree-backend/src/modules/resend/i18n/money.ts),
 * so commission amounts round the way the shop displays prices.
 */
const ZERO_DECIMAL_CURRENCIES = new Set([
  "HUF", "JPY", "KRW", "TWD", "VND",
  "CLP", "PYG", "UGX", "RWF", "UZS", "KES",
])

// bignumber.js rounding mode: ties round away from zero
const ROUND_HALF_UP = 4

export const currencyDecimals = (currencyCode: string): number =>
  ZERO_DECIMAL_CURRENCIES.has(currencyCode.toUpperCase()) ? 0 : 2

export const roundMoney = (
  value: BigNumberInput,
  currencyCode: string
): number =>
  MathBN.convert(value)
    .decimalPlaces(currencyDecimals(currencyCode), ROUND_HALF_UP)
    .toNumber()

/** `ratePercent` percent of `base`, rounded to the currency's precision. */
export const percentOf = (
  base: BigNumberInput,
  ratePercent: BigNumberInput,
  currencyCode: string
): number =>
  roundMoney(MathBN.div(MathBN.mult(base, ratePercent), 100), currencyCode)
