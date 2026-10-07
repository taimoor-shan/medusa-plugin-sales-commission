import { model } from "@medusajs/framework/utils"
import SalesRep from "./sales-rep"

/**
 * A bank transfer to a rep. It counts against everything approved so far,
 * whichever month that was earned in; `period` is the month it was paid in.
 */
const CommissionPayout = model
  .define("commission_payout", {
    id: model.id({ prefix: "scpay" }).primaryKey(),
    currency_code: model.text(),
    amount: model.bigNumber(),
    period: model.text(),
    paid_at: model.dateTime(),
    reference: model.text().nullable(),
    /** Set for payouts recorded together in one payment run */
    run_id: model.text().nullable(),
    /** What was payable to the rep, in this currency, when the payout was made */
    payable_before: model.bigNumber().nullable(),
    created_by: model.text().nullable(),
    sales_rep: model.belongsTo(() => SalesRep, { mappedBy: "payouts" }),
  })
  .indexes([{ on: ["period"] }])

export default CommissionPayout
