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
    /** The code in the rep's client link (`?ref=CODE`); null until one is made */
    client_link_code: model.text().nullable(),
    /**
     * Percent a new client who joins through the rep's link is credited at.
     * Null switches the link off: it stays shareable, but nobody is linked.
     */
    default_client_rate: model.bigNumber().nullable(),
    /** The language of the emails the rep gets, as the portal last showed it */
    locale: model.text().nullable(),
    /**
     * Whether the rep's business card is public: the page a printed QR code
     * opens, `<shop>/team/<card_slug>`. Starts off, so nobody's contact details
     * go public until the owner switches the card on.
     */
    card_enabled: model.boolean().default(false),
    /**
     * The card's address (`pirmin-troger`): lowercase letters, digits and
     * single hyphens, 3 to 60 characters (`normalizeCardSlug`). The rep keeps it
     * while the card is off, so a printed code can never open someone else's
     * card; a deleted rep gives it up.
     */
    card_slug: model.text().nullable(),
    /**
     * The line above the name on the card, the rep's title (`Sales Director`).
     * None shows the shop's own line, `Persönliche Beratung`.
     */
    card_title: model.text().nullable(),
    /** The line under the name on the card (`Sales Europe`, `Tirol, Österreich`) */
    card_region: model.text().nullable(),
    /** Whether the card offers WhatsApp next to the call button */
    card_whatsapp: model.boolean().default(true),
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
    {
      on: ["client_link_code"],
      unique: true,
      where: "client_link_code IS NOT NULL AND deleted_at IS NULL",
    },
    {
      on: ["card_slug"],
      unique: true,
      where: "card_slug IS NOT NULL AND deleted_at IS NULL",
    },
  ])

export default SalesRep
