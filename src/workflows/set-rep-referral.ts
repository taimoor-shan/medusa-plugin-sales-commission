import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { createRepReferralStep } from "./steps/create-rep-referral"
import { endOpenRepReferralStep } from "./steps/end-open-rep-referral"
import { resolveEffectiveFromStep } from "./steps/resolve-effective-from"
import { validateRepReferralStep } from "./steps/validate-rep-referral"

export type SetRepReferralWorkflowInput = {
  referred_sales_rep_id: string
  referrer_sales_rep_id: string
  level2_rate: number
  actor_id?: string | null
}

/**
 * Sets who referred a rep and the Level 2 rate that referrer earns on the
 * rep's clients, from the start of today (Budapest). A change ends the open
 * referral when the new one starts.
 */
export const setRepReferralWorkflow = createWorkflow(
  "set-rep-referral",
  function (input: SetRepReferralWorkflowInput) {
    validateRepReferralStep(input)

    const now = resolveEffectiveFromStep()

    endOpenRepReferralStep(
      transform({ input, now }, ({ input, now }) => ({
        referred_sales_rep_id: input.referred_sales_rep_id,
        ended_at: now,
        ended_by: input.actor_id ?? null,
      }))
    )

    const referral = createRepReferralStep(
      transform({ input, now }, ({ input, now }) => ({
        referrer_sales_rep_id: input.referrer_sales_rep_id,
        referred_sales_rep_id: input.referred_sales_rep_id,
        level2_rate: input.level2_rate,
        starts_at: now,
        created_by: input.actor_id ?? null,
      }))
    )

    return new WorkflowResponse(referral)
  }
)
