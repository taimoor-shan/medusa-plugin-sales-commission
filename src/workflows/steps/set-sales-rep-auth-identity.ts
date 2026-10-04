import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"

/**
 * Records which login belongs to a rep (null to unlink). Every portal request
 * checks it, so unlinking ends access at once, even for a token still valid.
 * Returns the login that was linked before.
 */
export const setSalesRepAuthIdentityStep = createStep(
  "set-sales-rep-auth-identity",
  async (
    input: { sales_rep_id: string; auth_identity_id: string | null },
    { container }
  ) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    const rep = await service.retrieveSalesRep(input.sales_rep_id)
    await service.updateSalesReps({
      id: rep.id,
      auth_identity_id: input.auth_identity_id,
    })

    const previous = rep.auth_identity_id ?? null

    return new StepResponse(previous, { id: rep.id, previous })
  },
  async (prior, { container }) => {
    if (!prior) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.updateSalesReps({
      id: prior.id,
      auth_identity_id: prior.previous,
    })
  }
)
