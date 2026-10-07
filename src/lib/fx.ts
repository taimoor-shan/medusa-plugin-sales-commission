import { BigNumberInput } from "@medusajs/framework/types"
import { MathBN } from "@medusajs/framework/utils"
import { roundMoney } from "./money"

/** Rates are kept as units of the quote currency per one euro, as the ECB publishes them. */
export const FX_BASE = "eur"
export const FX_QUOTE = "huf"

export type DayRate = { rate_date: string; rate: BigNumberInput }

/**
 * The days and rates in an ECB reference-rate file (the daily file has one
 * day, the 90-day file many). Days without the currency are skipped.
 */
export const parseEcbRates = (
  xml: string,
  currency = FX_QUOTE.toUpperCase()
): { rate_date: string; rate: number }[] => {
  const rates: { rate_date: string; rate: number }[] = []
  const day = /<Cube\s+time=['"](\d{4}-\d{2}-\d{2})['"]\s*>([\s\S]*?)<\/Cube>/g
  const own = new RegExp(
    `<Cube\\s+currency=['"]${currency}['"]\\s+rate=['"]([\\d.]+)['"]`
  )

  for (const match of xml.matchAll(day)) {
    const found = own.exec(match[2])
    const rate = found ? Number(found[1]) : NaN
    if (rate > 0) {
      rates.push({ rate_date: match[1], rate })
    }
  }

  return rates
}

/** The days between two "YYYY-MM-DD" dates. */
export const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)

/**
 * The rate in force on `date`: the latest rate dated on or before it, as long
 * as it is no more than `maxAgeDays` old. The ECB publishes on working days
 * only, so a weekend or a bank holiday uses the last published rate.
 */
export const rateInForce = <T extends DayRate>(
  rates: T[],
  date: string,
  maxAgeDays = 5
): T | undefined => {
  const latest = rates
    .filter((row) => row.rate_date <= date)
    .sort((a, b) => b.rate_date.localeCompare(a.rate_date))[0]

  return latest && daysBetween(latest.rate_date, date) <= maxAgeDays
    ? latest
    : undefined
}

/**
 * How many units of `to` one unit of `from` buys, from a euro-based rate
 * (units of the quote currency per euro). Only the base and quote currency
 * can be converted into each other.
 */
export const crossRate = ({
  from,
  to,
  eurRate,
}: {
  from: string
  to: string
  eurRate: BigNumberInput
}): number => {
  const f = from.toLowerCase()
  const t = to.toLowerCase()

  if (f === t) {
    return 1
  }
  if (f === FX_BASE && t === FX_QUOTE) {
    return MathBN.convert(eurRate).toNumber()
  }
  if (f === FX_QUOTE && t === FX_BASE) {
    return MathBN.div(1, eurRate).decimalPlaces(10).toNumber()
  }

  throw new Error(`There is no exchange rate between ${f.toUpperCase()} and ${t.toUpperCase()}`)
}

/** `amount` in `to` at `rate`, rounded to the currency's smallest unit. */
export const convertAmount = ({
  amount,
  rate,
  to,
}: {
  amount: BigNumberInput
  rate: BigNumberInput
  to: string
}): number => roundMoney(MathBN.mult(amount, rate), to)
