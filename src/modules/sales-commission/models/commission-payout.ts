import { model } from "@medusajs/framework/utils"
import SalesRep from "./sales-rep"

/** A bank transfer to a rep, recorded against the month it settles. */
const CommissionPayout = model
  .define("commission_payout", {
    id: model.id({ prefix: "scpay" }).primaryKey(),
    currency_code: model.text(),
    amount: model.bigNumber(),
    period: model.text(),
    paid_at: model.dateTime(),
    reference: model.text().nullable(),
    created_by: model.text().nullable(),
    sales_rep: model.belongsTo(() => SalesRep, { mappedBy: "payouts" }),
  })
  .indexes([{ on: ["period"] }])

export default CommissionPayout
