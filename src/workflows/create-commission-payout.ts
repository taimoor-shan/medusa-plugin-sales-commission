import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  createCommissionPayoutStep,
  CreateCommissionPayoutStepInput,
} from "./steps/create-commission-payout"

export const createCommissionPayoutWorkflow = createWorkflow(
  "create-commission-payout",
  function (input: CreateCommissionPayoutStepInput) {
    const payout = createCommissionPayoutStep(input)

    return new WorkflowResponse(payout)
  }
)
