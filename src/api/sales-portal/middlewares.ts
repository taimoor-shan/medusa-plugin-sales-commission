import {
  AuthenticatedMedusaRequest,
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"

export type PortalRep = {
  id: string
  name: string
  email: string
  phone: string | null
}

export type PortalRequest = AuthenticatedMedusaRequest & { sales_rep: PortalRep }

export const portalRep = (req: MedusaRequest): PortalRep =>
  (req as PortalRequest).sales_rep

/**
 * Runs after Medusa's `authenticate("sales_rep")`, which proves who the token
 * belongs to. This checks the rep may use the portal right now: they are
 * active and the login in the token is the one currently linked to them.
 * Ending a rep's access unlinks the login, so it stops working at once even
 * though the token itself is still valid.
 */
export const ensureActiveSalesRep = async (
  req: MedusaRequest,
  _res: MedusaResponse,
  next: MedusaNextFunction
) => {
  try {
    const { actor_id, auth_identity_id } = (req as AuthenticatedMedusaRequest)
      .auth_context
    const service: SalesCommissionModuleService = req.scope.resolve(
      SALES_COMMISSION_MODULE
    )

    const [rep] = await service.listSalesReps({ id: actor_id }, { take: 1 })
    if (
      !rep ||
      !rep.is_active ||
      !rep.auth_identity_id ||
      rep.auth_identity_id !== auth_identity_id
    ) {
      throw new MedusaError(
        MedusaError.Types.FORBIDDEN,
        "You don't have access to the sales portal"
      )
    }

    // Only what the portal may show
    ;(req as PortalRequest).sales_rep = {
      id: rep.id,
      name: rep.name,
      email: rep.email,
      phone: rep.phone ?? null,
    }
    next()
  } catch (error) {
    next(error)
  }
}
