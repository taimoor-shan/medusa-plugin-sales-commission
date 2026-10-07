import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  approveCommissionPeriodsStep,
  ApproveCommissionPeriodsStepInput,
} from "./steps/approve-commission-periods"

export const approveCommissionPeriodsWorkflow = createWorkflow(
  "approve-commission-periods",
  function (input: ApproveCommissionPeriodsStepInput) {
    return new WorkflowResponse(approveCommissionPeriodsStep(input))
  }
)
