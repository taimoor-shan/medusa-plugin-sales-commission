import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { cancelRepInviteStep } from "./steps/cancel-rep-invite"

export const cancelRepInviteWorkflow = createWorkflow(
  "cancel-rep-invite",
  function (input: { invite_id: string; recruiter_sales_rep_id: string }) {
    const invite = cancelRepInviteStep(input)

    return new WorkflowResponse(invite)
  }
)
