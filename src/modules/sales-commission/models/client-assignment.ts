import { model } from "@medusajs/framework/utils"
import SalesRep from "./sales-rep"

/**
 * A customer's salesperson and rate over [starts_at, ends_at). Rows are never
 * edited in place: a change closes the open row and opens a new one.
 */
const ClientAssignment = model
  .define("client_assignment", {
    id: model.id({ prefix: "sca" }).primaryKey(),
    customer_id: model.text(),
    commission_rate: model.bigNumber(),
    starts_at: model.dateTime(),
    ends_at: model.dateTime().nullable(),
    created_by: model.text().nullable(),
    ended_by: model.text().nullable(),
    /** Who made it: the owner, or a new client who followed the rep's client link */
    source: model.enum(["admin", "link"]).default("admin"),
    /** The code of the link the client followed, when `source` is "link" */
    link_code: model.text().nullable(),
    sales_rep: model.belongsTo(() => SalesRep, { mappedBy: "assignments" }),
  })
  .indexes([
    {
      on: ["customer_id"],
      unique: true,
      where: "ends_at IS NULL AND deleted_at IS NULL",
    },
  ])

export default ClientAssignment
