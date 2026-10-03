import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  updateSalesRepStep,
  UpdateSalesRepStepInput,
} from "./steps/update-sales-rep"

export const updateSalesRepWorkflow = createWorkflow(
  "update-sales-rep",
  function (input: UpdateSalesRepStepInput) {
    const salesRep = updateSalesRepStep(input)

    return new WorkflowResponse(salesRep)
  }
)
