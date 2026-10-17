import { model } from "@medusajs/framework/utils"
import { CLIENT_LINK_OUTCOMES } from "../../../lib/client-link"

/**
 * A new client who arrived through a rep's client link, and what became of it.
 * One per client: the first answer stands, so the same account can't be linked
 * twice and a later link can't take it over. Kept for the cases where the
 * client was not linked, so "why wasn't my client credited?" has an answer.
 */
const LinkClaim = model
  .define("link_claim", {
    id: model.id({ prefix: "slc" }).primaryKey(),
    customer_id: model.text(),
    /** The code the client followed, as the storefront sent it */
    code: model.text(),
    /** The rep behind the code; null when no rep has it */
    sales_rep_id: model.text().nullable(),
    outcome: model.enum(CLIENT_LINK_OUTCOMES),
    /** The assignment made, when the client was linked */
    assignment_id: model.text().nullable(),
    /** Who the client was when they joined, kept even if the account is deleted */
    client_name: model.text(),
    client_email: model.text(),
  })
  .indexes([
    { on: ["customer_id"], unique: true, where: "deleted_at IS NULL" },
    { on: ["sales_rep_id"] },
  ])

export default LinkClaim
