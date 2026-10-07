import { model } from "@medusajs/framework/utils"
import SalesRep from "./sales-rep"

/**
 * What one rep earned on one paid order, with the rate and net value
 * snapshotted. Voiding keeps the row and records the month of the void.
 */
const CommissionEntry = model
  .define("commission_entry", {
    id: model.id({ prefix: "sce" }).primaryKey(),
    type: model.enum(["direct", "level2"]),
    order_id: model.text(),
    order_display_id: model.number(),
    order_created_at: model.dateTime(),
    customer_id: model.text(),
    client_name: model.text(),
    source_sales_rep_id: model.text().nullable(),
    client_assignment_id: model.text(),
    rep_referral_id: model.text().nullable(),
    currency_code: model.text(),
    base_amount: model.bigNumber(),
    rate: model.bigNumber(),
    amount: model.bigNumber(),
    /** The currency of the rep's balance; same as `currency_code` without conversion */
    settlement_currency_code: model.text().nullable(),
    /** `amount` in the settlement currency, rounded once when earned */
    settlement_amount: model.bigNumber().nullable(),
    /** Settlement currency per unit of the order's currency; null without conversion */
    fx_rate: model.bigNumber().nullable(),
    fx_rate_date: model.text().nullable(),
    fx_source: model.text().nullable(),
    payment_id: model.text().nullable(),
    earned_at: model.dateTime(),
    period: model.text(),
    voided_at: model.dateTime().nullable(),
    void_period: model.text().nullable(),
    void_reason: model.text().nullable(),
    sales_rep: model.belongsTo(() => SalesRep, {
      mappedBy: "commission_entries",
    }),
  })
  .indexes([
    { on: ["order_id", "type"], unique: true, where: "deleted_at IS NULL" },
    { on: ["period"] },
    { on: ["void_period"] },
    { on: ["customer_id"] },
  ])

export default CommissionEntry
