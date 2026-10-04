import { setAuthAppMetadataStep } from "@medusajs/medusa/core-flows"
import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { ensurePortalAuthIdentityStep } from "./steps/ensure-portal-auth-identity"
import { setSalesRepAuthIdentityStep } from "./steps/set-sales-rep-auth-identity"
import { validatePortalAccessTargetStep } from "./steps/validate-portal-access-target"

export type GrantPortalAccessWorkflowInput = { sales_rep_id: string }

/**
 * Gives a rep a sales portal login using Medusa's own auth: a login for their
 * email, linked to them as the `sales_rep` actor. Signing in, forgot-password
 * and password reset are Medusa's `/auth/sales_rep/emailpass` routes; the rep
 * sets a first password with forgot-password. Granting again after a revoke
 * reuses the same login, so the rep keeps their password.
 */
export const grantPortalAccessWorkflow = createWorkflow(
  "grant-portal-access",
  function (input: GrantPortalAccessWorkflowInput) {
    const salesRep = validatePortalAccessTargetStep(input)

    const identity = ensurePortalAuthIdentityStep(
      transform({ salesRep }, ({ salesRep }) => ({
        email: salesRep.email,
        sales_rep_id: salesRep.id,
      }))
    )

    // A login kept from an earlier grant is already linked, and Medusa's step
    // refuses to set a key that exists
    when({ identity }, ({ identity }) => !identity.already_linked).then(() => {
      setAuthAppMetadataStep(
        transform({ identity, salesRep }, ({ identity, salesRep }) => ({
          authIdentityId: identity.auth_identity_id,
          actorType: "sales_rep",
          value: salesRep.id,
        }))
      )
    })

    setSalesRepAuthIdentityStep(
      transform({ identity, salesRep }, ({ identity, salesRep }) => ({
        sales_rep_id: salesRep.id,
        auth_identity_id: identity.auth_identity_id,
      }))
    )

    return new WorkflowResponse(
      transform({ salesRep }, ({ salesRep }) => ({
        id: salesRep.id,
        email: salesRep.email,
      }))
    )
  }
)
