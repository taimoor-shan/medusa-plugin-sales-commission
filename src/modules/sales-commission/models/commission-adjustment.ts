import { model } from "@medusajs/framework/utils"
import SalesRep from "./sales-rep"

/** A manual, signed correction with a required reason. Never edited. */
const CommissionAdjustment = model
  .define("commission_adjustment", {
    id: model.id({ prefix: "scadj" }).primaryKey(),
    currency_code: model.text(),
    amount: model.bigNumber(),
    period: model.text(),
    reason: model.text(),
    order_id: model.text().nullable(),
    created_by: model.text().nullable(),
    sales_rep: model.belongsTo(() => SalesRep, { mappedBy: "adjustments" }),
  })
  .indexes([{ on: ["period"] }])

export default CommissionAdjustment
