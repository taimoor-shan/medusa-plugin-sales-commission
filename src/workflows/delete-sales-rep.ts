import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { deleteRepRecordsStep } from "./steps/delete-rep-records"
import { softDeleteSalesRepStep } from "./steps/soft-delete-sales-rep"
import { validateRepDeletionStep } from "./steps/validate-rep-deletion"
import { revokePortalAccessWorkflow } from "./revoke-portal-access"

export type DeleteSalesRepWorkflowInput = {
  id: string
  deleted_by?: string | null
}

/**
 * Deletes a rep who has no money on record and nothing still running: ends
 * their portal login, withdraws the invitations they sent, removes what
 * belongs to them, then the rep. Refused with every reason that is in the way
 * otherwise; such a rep is deactivated instead. Each step is undone if a later
 * one fails.
 */
export const deleteSalesRepWorkflow = createWorkflow(
  "delete-sales-rep",
  function (input: DeleteSalesRepWorkflowInput) {
    validateRepDeletionStep({ id: input.id })
    revokePortalAccessWorkflow.runAsStep({
      input: { sales_rep_id: input.id },
    })
    const removed = deleteRepRecordsStep({
      id: input.id,
      deleted_by: input.deleted_by,
    })
    softDeleteSalesRepStep({ id: input.id })

    return new WorkflowResponse(removed)
  }
)
