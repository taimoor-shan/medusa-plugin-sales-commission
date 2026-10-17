import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { SALES_COMMISSION_MODULE } from "../../../../../modules/sales-commission"
import SalesCommissionModuleService from "../../../../../modules/sales-commission/service"
import {
  loadAdminClientLink,
  makeClientLinkCode,
} from "../../../../../utils/client-links"

/**
 * The rep's client link: the code and address, whether it links clients (the
 * rep must be active and have a standard rate), and the latest clients who
 * came through it, including those who were not linked and why. A rep who has
 * no code yet gets one the first time the owner looks.
 */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  res.json({ client_link: await loadAdminClientLink(req.scope, req.params.id) })
}

/**
 * Makes the rep a new code. The old link stops working at once, which is the
 * remedy for a link that got into the wrong hands.
 */
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const service: SalesCommissionModuleService = req.scope.resolve(
    SALES_COMMISSION_MODULE
  )
  // 404 for a rep that doesn't exist
  await service.retrieveSalesRep(req.params.id)
  await makeClientLinkCode(service, req.params.id)

  res.json({ client_link: await loadAdminClientLink(req.scope, req.params.id) })
}
