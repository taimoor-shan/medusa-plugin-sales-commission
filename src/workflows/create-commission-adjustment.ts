import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  createCommissionAdjustmentStep,
  CreateCommissionAdjustmentStepInput,
} from "./steps/create-commission-adjustment"

export const createCommissionAdjustmentWorkflow = createWorkflow(
  "create-commission-adjustment",
  function (input: CreateCommissionAdjustmentStepInput) {
    const adjustment = createCommissionAdjustmentStep(input)

    return new WorkflowResponse(adjustment)
  }
)
