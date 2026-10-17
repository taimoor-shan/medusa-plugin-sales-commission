import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { normalizeClientLinkCode } from "../../../lib/client-link"
import { SALES_COMMISSION_MODULE } from "../../../modules/sales-commission"
import SalesCommissionModuleService from "../../../modules/sales-commission/service"

/**
 * Whose link this is, for the storefront to say "you're joining through Peter
 * Nagy" next to the sign-up form. Public, and shows only the rep's name, which
 * the rep shares by sharing the link. A code nobody has, or a rep who can't
 * take clients, answers the same way, so nothing is learned by guessing.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service: SalesCommissionModuleService = req.scope.resolve(
    SALES_COMMISSION_MODULE
  )
  res.setHeader("Cache-Control", "no-store")

  const code = normalizeClientLinkCode(req.params.code)
  const [rep] = code
    ? await service.listSalesReps({ client_link_code: code }, { take: 1 })
    : []

  if (!rep || !rep.is_active) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "This link isn't valid",
      "link_invalid"
    )
  }

  res.json({ link: { rep_name: rep.name } })
}
