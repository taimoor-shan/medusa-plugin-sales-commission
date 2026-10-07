import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"
import { assertEmailAvailable } from "./sales-rep-email"

export type ValidateRepApplicationStepInput = {
  invite_id: string
  /** Also check what approving needs: an active recruiter and a free email */
  for_approval?: boolean
}

const invalid = (message: string) =>
  new MedusaError(MedusaError.Types.INVALID_DATA, message)

const WHY_NOT: Record<string, string> = {
  invited: "hasn't been submitted yet",
  approved: "was already approved",
  declined: "was already declined",
  canceled: "was canceled by the recruiter",
}

/**
 * Loads an application the owner is about to decide on. Only an application
 * the candidate has submitted can be decided, and once.
 */
export const validateRepApplicationStep = createStep(
  "validate-rep-application",
  async (input: ValidateRepApplicationStepInput, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )

    const invite = await service.retrieveRepInvite(input.invite_id)
    if (invite.status !== "applied") {
      throw invalid(`This application ${WHY_NOT[invite.status] ?? "can't be decided"}`)
    }

    const recruiter = await service.retrieveSalesRep(invite.recruiter_sales_rep_id)
    if (input.for_approval) {
      if (!recruiter.is_active) {
        throw invalid(
          `${recruiter.name} is inactive. Reactivate them first, or decline this application`
        )
      }
      await assertEmailAvailable(service, invite.email)
    }

    return new StepResponse({
      invite,
      recruiter: { id: recruiter.id, name: recruiter.name, email: recruiter.email },
    })
  }
)
