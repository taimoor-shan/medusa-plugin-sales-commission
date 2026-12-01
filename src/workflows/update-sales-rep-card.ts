import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  updateSalesRepCardStep,
  UpdateSalesRepCardStepInput,
} from "./steps/update-sales-rep-card"

/** Saves the owner's change to a rep's business card (see `applyCardUpdate`) */
export const updateSalesRepCardWorkflow = createWorkflow(
  "update-sales-rep-card",
  function (input: UpdateSalesRepCardStepInput) {
    const previous = updateSalesRepCardStep(input)

    return new WorkflowResponse(previous)
  }
)
