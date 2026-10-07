import { model } from "@medusajs/framework/utils"
import ClientAssignment from "./client-assignment"
import CommissionAdjustment from "./commission-adjustment"
import CommissionEntry from "./commission-entry"
import CommissionPayout from "./commission-payout"
import SalesRepContract from "./sales-rep-contract"

const SalesRep = model
  .define("sales_rep", {
    id: model.id({ prefix: "srep" }).primaryKey(),
    name: model.text().searchable(),
    email: model.text().searchable(),
    phone: model.text().nullable(),
    is_active: model.boolean().default(true),
    notes: model.text().nullable(),
    /**
     * The currency the rep is paid in ("eur" or "huf"). Commission earned in
     * the other one is converted when it is earned. Null pays each currency as
     * it was earned, with a balance and a payout per currency.
     */
    payout_currency_code: model.text().nullable(),
    /** The auth identity of the rep's sales portal login; null means no portal access */
    auth_identity_id: model.text().nullable(),
    assignments: model.hasMany(() => ClientAssignment, { mappedBy: "sales_rep" }),
    contracts: model.hasMany(() => SalesRepContract, { mappedBy: "sales_rep" }),
    commission_entries: model.hasMany(() => CommissionEntry, {
      mappedBy: "sales_rep",
    }),
    adjustments: model.hasMany(() => CommissionAdjustment, {
      mappedBy: "sales_rep",
    }),
    payouts: model.hasMany(() => CommissionPayout, { mappedBy: "sales_rep" }),
  })
  .indexes([
    { on: ["email"], unique: true, where: "deleted_at IS NULL" },
    {
      on: ["auth_identity_id"],
      unique: true,
      where: "auth_identity_id IS NOT NULL AND deleted_at IS NULL",
    },
  ])

export default SalesRep
