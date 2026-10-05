import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  createSalesRepContractStep,
  CreateSalesRepContractStepInput,
} from "./steps/create-sales-rep-contract"

export const uploadSalesRepContractWorkflow = createWorkflow(
  "upload-sales-rep-contract",
  function (input: CreateSalesRepContractStepInput) {
    const contract = createSalesRepContractStep(input)

    return new WorkflowResponse(contract)
  }
)
