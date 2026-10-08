import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { SALES_COMMISSION_MODULE } from "../../../../../modules/sales-commission"
import SalesCommissionModuleService from "../../../../../modules/sales-commission/service"
import {
  adminApplicationView,
  approvalBlockers,
} from "../../../../../utils/applications"
import { recruitingSettings } from "../../../../../utils/invites"

/**
 * One application with the recruiter, the terms the approval form starts
 * with, and anything that would stop an approval, so it is shown up front.
 */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const service: SalesCommissionModuleService = req.scope.resolve(
    SALES_COMMISSION_MODULE
  )

  const invite = await service.retrieveRepInvite(req.params.id)
  // A recruiter who was deleted since leaves the record of an old application
  const [recruiter] = await service.listSalesReps(
    { id: invite.recruiter_sales_rep_id },
    { take: 1 }
  )
  const settings = recruitingSettings(service)

  res.json({
    application: adminApplicationView(invite, recruiter),
    recruiter: recruiter
      ? {
          id: recruiter.id,
          name: recruiter.name,
          email: recruiter.email,
          is_active: recruiter.is_active,
        }
      : null,
    defaults: {
      level2_rate: settings.level2_default_rate,
      level2_months: settings.level2_default_months,
    },
    blockers: await approvalBlockers(req.scope, invite, recruiter),
  })
}
