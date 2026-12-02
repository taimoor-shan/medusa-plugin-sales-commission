import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { loadAdminCard } from "../../../../../utils/business-cards"
import { updateSalesRepCardWorkflow } from "../../../../../workflows/update-sales-rep-card"
import { AdminUpdateSalesRepCardType } from "../../validators"

/**
 * The rep's business card: whether it is on, its address, title and region, the
 * WhatsApp switch, the address on the shop, and whether anyone can open it
 * (`live`, and `reason` when not: `off`, `rep_inactive` or `no_address`).
 * The name, email and phone on the card are the rep's own details.
 */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  res.json({ card: await loadAdminCard(req.scope, req.params.id) })
}

/**
 * Changes the card; what is left out stays as it is. A refusal is a 400 with
 * the reason in the message and one of these codes: `address_invalid` (not an
 * address, or none when switching on), `address_taken` (another rep has it) or
 * `phone_not_international` (switching on a rep whose phone has no country
 * code). Answers with the card as it is now.
 */
export async function POST(
  req: AuthenticatedMedusaRequest<AdminUpdateSalesRepCardType>,
  res: MedusaResponse
) {
  await updateSalesRepCardWorkflow(req.scope).run({
    input: { id: req.params.id, ...req.validatedBody },
  })

  res.json({ card: await loadAdminCard(req.scope, req.params.id) })
}
