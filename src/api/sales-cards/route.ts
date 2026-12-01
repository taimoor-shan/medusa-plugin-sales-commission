import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"
import { listLiveCards } from "../../utils/business-cards"

/**
 * Every live business card, for the storefront's `/team` page: each one's
 * address, name and region, by name. Public, and nothing else about a rep
 * leaves it: no email, phone or id. Never cached, so a card the owner
 * switches on or off shows at the next visit.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service: SalesCommissionModuleService = req.scope.resolve(
    SALES_COMMISSION_MODULE
  )
  res.setHeader("Cache-Control", "no-store")

  res.json({ cards: await listLiveCards(service) })
}
