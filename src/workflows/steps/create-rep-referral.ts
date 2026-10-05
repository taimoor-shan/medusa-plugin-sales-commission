import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"

export type CreateRepReferralStepInput = {
  referrer_sales_rep_id: string
  referred_sales_rep_id: string
  level2_rate: number
  starts_at: Date
  created_by?: string | null
}

export const createRepReferralStep = createStep(
  "create-rep-referral",
  async (input: CreateRepReferralStepInput, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    const referral = await service.createRepReferrals({
      ...input,
      created_by: input.created_by ?? null,
    })

    return new StepResponse(referral, referral.id)
  },
  async (referralId, { container }) => {
    if (!referralId) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.deleteRepReferrals(referralId)
  }
)
