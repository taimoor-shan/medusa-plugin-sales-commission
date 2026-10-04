import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { setSalesRepAuthIdentityStep } from "./steps/set-sales-rep-auth-identity"

export type RevokePortalAccessWorkflowInput = { sales_rep_id: string }

/**
 * Ends a rep's portal access at once by unlinking their login. Every portal
 * request checks that link, so a token that is still valid stops working too.
 * The login itself stays: it can't be changed back to "no actor" (Medusa
 * merges app metadata), and keeping it means granting access again needs no new
 * password. Does nothing for a rep without access.
 */
export const revokePortalAccessWorkflow = createWorkflow(
  "revoke-portal-access",
  function (input: RevokePortalAccessWorkflowInput) {
    const previousIdentityId = setSalesRepAuthIdentityStep({
      sales_rep_id: input.sales_rep_id,
      auth_identity_id: null,
    })

    return new WorkflowResponse(
      transform({ previousIdentityId }, ({ previousIdentityId }) => ({
        had_access: !!previousIdentityId,
      }))
    )
  }
)
