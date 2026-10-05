import CustomerModule from "@medusajs/medusa/customer"
import { defineLink } from "@medusajs/framework/utils"
import SalesCommissionModule from "../modules/sales-commission"

/** client_assignment.customer: the client behind an assignment (read-only). */
export default defineLink(
  {
    linkable: SalesCommissionModule.linkable.clientAssignment,
    field: "customer_id",
  },
  CustomerModule.linkable.customer,
  { readOnly: true }
)
