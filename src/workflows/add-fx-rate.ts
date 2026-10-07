import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { addFxRateStep, AddFxRateStepInput } from "./steps/add-fx-rate"

export const addFxRateWorkflow = createWorkflow(
  "add-fx-rate",
  function (input: AddFxRateStepInput) {
    return new WorkflowResponse(addFxRateStep(input))
  }
)
