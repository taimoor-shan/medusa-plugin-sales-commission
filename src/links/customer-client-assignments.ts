import CustomerModule from "@medusajs/medusa/customer"
import { defineLink } from "@medusajs/framework/utils"
import SalesCommissionModule from "../modules/sales-commission"

/**
 * customer.client_assignment: a customer's salesperson history. Read-only,
 * resolved through client_assignment.customer_id (no link table).
 */
export default defineLink(
  {
    linkable: CustomerModule.linkable.customer,
    field: "id",
    isList: true,
  },
  {
    ...SalesCommissionModule.linkable.clientAssignment.id,
    primaryKey: "customer_id",
  },
  { readOnly: true }
)
