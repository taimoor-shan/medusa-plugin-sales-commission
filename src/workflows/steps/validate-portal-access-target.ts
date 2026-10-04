import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"

const invalid = (message: string) =>
  new MedusaError(MedusaError.Types.INVALID_DATA, message)

/** Only an active rep without portal access can be given access. */
export const validatePortalAccessTargetStep = createStep(
  "validate-portal-access-target",
  async ({ sales_rep_id }: { sales_rep_id: string }, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    const rep = await service.retrieveSalesRep(sales_rep_id)

    if (!rep.is_active) {
      throw invalid(`${rep.name} is inactive and can't be given portal access`)
    }
    if (rep.auth_identity_id) {
      throw invalid(`${rep.name} already has portal access`)
    }

    return new StepResponse({ id: rep.id, email: rep.email })
  }
)
