import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { portalLinks } from "../../../../../lib/portal"
import { SALES_COMMISSION_MODULE } from "../../../../../modules/sales-commission"
import SalesCommissionModuleService from "../../../../../modules/sales-commission/service"
import { grantPortalAccessWorkflow } from "../../../../../workflows/grant-portal-access"
import { revokePortalAccessWorkflow } from "../../../../../workflows/revoke-portal-access"

/**
 * Gives the rep a portal login. Returns the links to pass on: the rep sets a
 * first password through the portal's forgot-password page.
 */
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const service: SalesCommissionModuleService = req.scope.resolve(
    SALES_COMMISSION_MODULE
  )
  const { result } = await grantPortalAccessWorkflow(req.scope).run({
    input: { sales_rep_id: req.params.id },
  })

  res.json({
    portal: { status: "active" },
    ...portalLinks(service.getOptions().portal_url, result.email),
  })
}

/** Ends the rep's portal access at once. A rep without access is left as is. */
export async function DELETE(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  await revokePortalAccessWorkflow(req.scope).run({
    input: { sales_rep_id: req.params.id },
  })

  res.json({ portal: { status: "none" } })
}
