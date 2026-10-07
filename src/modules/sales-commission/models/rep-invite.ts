import { model } from "@medusajs/framework/utils"

/**
 * A rep's invitation of someone to join, and what comes of it. The invite
 * link carries a random token; only its hash is stored. An invite is not a
 * rep: nothing is paid and nobody gets access until the owner approves it.
 */
const RepInvite = model
  .define("rep_invite", {
    id: model.id({ prefix: "srinv" }).primaryKey(),
    recruiter_sales_rep_id: model.text(),
    email: model.text(),
    name: model.text(),
    note: model.text().nullable(),
    token_hash: model.text(),
    status: model
      .enum(["invited", "applied", "approved", "declined", "canceled"])
      .default("invited"),
    expires_at: model.dateTime(),
    /** The language of the emails about this invite: the recruiter's portal language */
    locale: model.text().nullable(),
    /** When the link was last emailed; sending it again has to wait a minute */
    last_sent_at: model.dateTime().nullable(),
    applicant_name: model.text().nullable(),
    applicant_phone: model.text().nullable(),
    applicant_company: model.text().nullable(),
    requested_currency_code: model.text().nullable(),
    terms_accepted_at: model.dateTime().nullable(),
    applied_at: model.dateTime().nullable(),
    decided_by: model.text().nullable(),
    decided_at: model.dateTime().nullable(),
    decision_reason: model.text().nullable(),
    /** The rep created when the owner approved the application */
    sales_rep_id: model.text().nullable(),
  })
  .indexes([
    { on: ["token_hash"], unique: true, where: "deleted_at IS NULL" },
    {
      on: ["email"],
      unique: true,
      where: "status IN ('invited', 'applied') AND deleted_at IS NULL",
    },
    { on: ["recruiter_sales_rep_id"] },
  ])

export default RepInvite
