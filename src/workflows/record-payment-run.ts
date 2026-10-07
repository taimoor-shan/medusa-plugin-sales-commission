import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  recordPaymentRunStep,
  RecordPaymentRunStepInput,
} from "./steps/record-payment-run"

export const recordPaymentRunWorkflow = createWorkflow(
  "record-payment-run",
  function (input: RecordPaymentRunStepInput) {
    return new WorkflowResponse(recordPaymentRunStep(input))
  }
)
