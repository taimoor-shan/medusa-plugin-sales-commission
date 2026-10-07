import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { reopenCommissionPeriodStep } from "./steps/reopen-commission-period"

export const reopenCommissionPeriodWorkflow = createWorkflow(
  "reopen-commission-period",
  function () {
    return new WorkflowResponse(reopenCommissionPeriodStep())
  }
)
