import { model } from "@medusajs/framework/utils"

/**
 * The owner approved a month's statements. Everything earned up to and
 * including the latest approved month is payable. Approval only moves
 * forward; the latest one can be undone while nothing has been paid after it.
 */
const PeriodApproval = model
  .define("period_approval", {
    id: model.id({ prefix: "scpa" }).primaryKey(),
    period: model.text(),
    approved_by: model.text().nullable(),
    approved_at: model.dateTime(),
  })
  .indexes([{ on: ["period"], unique: true, where: "deleted_at IS NULL" }])

export default PeriodApproval
