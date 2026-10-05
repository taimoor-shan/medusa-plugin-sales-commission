import { model } from "@medusajs/framework/utils"
import SalesRep from "./sales-rep"

/**
 * A signed contract, stored in the database rather than the file provider:
 * file-local serves "private" uploads from the public /static folder.
 * Only the admin download route returns the content.
 */
const SalesRepContract = model.define("sales_rep_contract", {
  id: model.id({ prefix: "srepc" }).primaryKey(),
  file_name: model.text(),
  mime_type: model.text(),
  size_bytes: model.number(),
  content_base64: model.text(),
  uploaded_by: model.text().nullable(),
  sales_rep: model.belongsTo(() => SalesRep, { mappedBy: "contracts" }),
})

export default SalesRepContract
