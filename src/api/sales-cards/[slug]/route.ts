import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SALES_COMMISSION_MODULE } from "../../../modules/sales-commission"
import SalesCommissionModuleService from "../../../modules/sales-commission/service"
import { findLiveCard } from "../../../utils/business-cards"

/**
 * The business card behind `<shop>/team/<slug>`, for the storefront to draw
 * the page and the "save contact" file. Public, and answers only the card's
 * six fields: name, email, phone, title (the line above the name, null when
 * none is set), region and whether to offer WhatsApp.
 *
 * Never an error for a card that isn't there: a card that is off, a rep who
 * is inactive or deleted and an address nobody has all answer `{ card: null }`
 * with a 200, so nothing is learned by guessing, and the storefront can tell
 * "no such card" from "the backend could not be asked". Never cached either:
 * a card the owner switches off must be gone at the next visit.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service: SalesCommissionModuleService = req.scope.resolve(
    SALES_COMMISSION_MODULE
  )
  res.setHeader("Cache-Control", "no-store")

  res.json({ card: await findLiveCard(service, req.params.slug) })
}
