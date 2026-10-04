import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { endOpenRepReferralStep } from "./steps/end-open-rep-referral"
import { resolveEffectiveFromStep } from "./steps/resolve-effective-from"

export type EndRepReferralWorkflowInput = {
  referred_sales_rep_id: string
  actor_id?: string | null
}

export const endRepReferralWorkflow = createWorkflow(
  "end-rep-referral",
  function (input: EndRepReferralWorkflowInput) {
    const endedAt = resolveEffectiveFromStep()

    const referral = endOpenRepReferralStep(
      transform({ input, endedAt }, ({ input, endedAt }) => ({
        referred_sales_rep_id: input.referred_sales_rep_id,
        ended_at: endedAt,
        ended_by: input.actor_id ?? null,
        required: true,
      }))
    )

    return new WorkflowResponse(referral)
  }
)
