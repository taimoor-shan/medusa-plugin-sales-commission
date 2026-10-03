import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { deleteCommissionPayoutStep } from "./steps/delete-commission-payout"

export const deleteCommissionPayoutWorkflow = createWorkflow(
  "delete-commission-payout",
  function (input: { id: string }) {
    const id = deleteCommissionPayoutStep(input)

    return new WorkflowResponse(id)
  }
)
