import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"

export type EndOpenRepReferralStepInput = {
  referred_sales_rep_id: string
  ended_at: Date
  ended_by?: string | null
  /** Throw instead of doing nothing when the rep has no open referral */
  required?: boolean
}

export const endOpenRepReferralStep = createStep(
  "end-open-rep-referral",
  async (input: EndOpenRepReferralStepInput, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    const [open] = await service.listRepReferrals(
      { referred_sales_rep_id: input.referred_sales_rep_id, ends_at: null },
      { take: 1 }
    )

    if (!open) {
      if (input.required) {
        throw new MedusaError(
          MedusaError.Types.NOT_FOUND,
          `Sales rep ${input.referred_sales_rep_id} has no current referrer`
        )
      }
      return new StepResponse(null, null)
    }

    const ended = await service.updateRepReferrals({
      id: open.id,
      ends_at: input.ended_at,
      ended_by: input.ended_by ?? null,
    })

    return new StepResponse(ended, open.id)
  },
  async (referralId, { container }) => {
    if (!referralId) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.updateRepReferrals({
      id: referralId,
      ends_at: null,
      ended_by: null,
    })
  }
)
