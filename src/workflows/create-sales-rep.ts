import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  createSalesRepStep,
  CreateSalesRepStepInput,
} from "./steps/create-sales-rep"

export const createSalesRepWorkflow = createWorkflow(
  "create-sales-rep",
  function (input: CreateSalesRepStepInput) {
    const salesRep = createSalesRepStep(input)

    return new WorkflowResponse(salesRep)
  }
)
