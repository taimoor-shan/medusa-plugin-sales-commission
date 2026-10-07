import { model } from "@medusajs/framework/utils"

/**
 * An exchange rate for one day: how many units of the quote currency one unit
 * of the base currency buys. Commission earned in one currency is converted
 * to a rep's payout currency at the rate of the day it was earned, and the
 * rate used is stored on the entry, so these rows can change without
 * touching anything already earned.
 */
const FxRate = model
  .define("fx_rate", {
    id: model.id({ prefix: "scfx" }).primaryKey(),
    base_currency_code: model.text(),
    quote_currency_code: model.text(),
    rate_date: model.text(),
    rate: model.bigNumber(),
    source: model.text(),
    created_by: model.text().nullable(),
  })
  .indexes([
    {
      on: ["base_currency_code", "quote_currency_code", "rate_date"],
      unique: true,
      where: "deleted_at IS NULL",
    },
  ])

export default FxRate
