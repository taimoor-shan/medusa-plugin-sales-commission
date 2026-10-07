import { MedusaError } from "@medusajs/framework/utils"
import {
  currencyDecimals,
  hasValidPrecision,
  isCurrencyCode,
} from "../lib/money"

const invalid = (message: string) =>
  new MedusaError(MedusaError.Types.INVALID_DATA, message)

/** Amounts a rep is paid or adjusted by are in a real currency, to its smallest unit. */
export const assertMoney = (
  amount: number,
  currencyCode: string,
  label: string
) => {
  if (!isCurrencyCode(currencyCode)) {
    throw invalid(`${currencyCode} is not a currency code (use EUR or HUF)`)
  }
  if (!hasValidPrecision(amount, currencyCode)) {
    throw invalid(
      `${label} in ${currencyCode.toUpperCase()} can have at most ${currencyDecimals(currencyCode)} decimals`
    )
  }
}

/** A rep with a payout currency is paid and adjusted in that currency only. */
export const assertPayoutCurrency = (
  rep: { name: string; payout_currency_code?: string | null },
  currencyCode: string
) => {
  const own = rep.payout_currency_code?.toLowerCase()
  if (own && own !== currencyCode.toLowerCase()) {
    throw invalid(
      `${rep.name} is paid in ${own.toUpperCase()}. Use ${own.toUpperCase()} instead of ${currencyCode.toUpperCase()}`
    )
  }
}
