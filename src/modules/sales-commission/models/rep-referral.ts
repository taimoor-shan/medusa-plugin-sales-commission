import { model } from "@medusajs/framework/utils"

/**
 * "Referrer brought in referred" over [starts_at, ends_at), with the Level 2
 * rate the referrer earns on the referred rep's clients.
 */
const RepReferral = model
  .define("rep_referral", {
    id: model.id({ prefix: "srr" }).primaryKey(),
    referrer_sales_rep_id: model.text(),
    referred_sales_rep_id: model.text(),
    level2_rate: model.bigNumber(),
    starts_at: model.dateTime(),
    ends_at: model.dateTime().nullable(),
    /** Level 2 stops earning at this time without anyone ending the referral */
    expires_at: model.dateTime().nullable(),
    created_by: model.text().nullable(),
    ended_by: model.text().nullable(),
  })
  .indexes([
    {
      on: ["referred_sales_rep_id"],
      unique: true,
      where: "ends_at IS NULL AND deleted_at IS NULL",
    },
    { on: ["referrer_sales_rep_id"] },
  ])

export default RepReferral
