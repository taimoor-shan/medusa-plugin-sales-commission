import { MathBN, MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { referralError } from "../../lib/referral"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"

export type ValidateRepReferralStepInput = {
  referred_sales_rep_id: string
  referrer_sales_rep_id: string
  level2_rate: number
}

const invalid = (message: string) =>
  new MedusaError(MedusaError.Types.INVALID_DATA, message)

export const validateRepReferralStep = createStep(
  "validate-rep-referral",
  async (input: ValidateRepReferralStepInput, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.retrieveSalesRep(input.referred_sales_rep_id)
    const referrer = await service.retrieveSalesRep(input.referrer_sales_rep_id)

    if (input.level2_rate < 0 || input.level2_rate > 100) {
      throw invalid("Level 2 rate must be between 0 and 100 percent")
    }

    // A referral past its expiry no longer earns Level 2, so it neither
    // closes a loop nor counts as the referral already in place
    const now = Date.now()
    const openReferrals = (
      await service.listRepReferrals({ ends_at: null })
    ).filter(
      (referral) =>
        !referral.expires_at || new Date(referral.expires_at).getTime() > now
    )
    const error = referralError({
      referrerId: input.referrer_sales_rep_id,
      referredId: input.referred_sales_rep_id,
      openReferrals,
    })
    if (error === "self") {
      throw invalid("A sales rep can't refer themselves")
    }
    if (error === "cycle") {
      throw invalid("This referral would create a referral loop")
    }

    if (!referrer.is_active) {
      throw invalid(
        `Sales rep ${referrer.name} is inactive and can't earn new Level 2 commission`
      )
    }

    const current = openReferrals.find(
      (referral) =>
        referral.referred_sales_rep_id === input.referred_sales_rep_id
    )
    if (
      current &&
      current.referrer_sales_rep_id === input.referrer_sales_rep_id &&
      MathBN.eq(current.level2_rate, input.level2_rate)
    ) {
      throw invalid("This referral is already in place at this rate")
    }

    return new StepResponse(current ?? null)
  }
)
