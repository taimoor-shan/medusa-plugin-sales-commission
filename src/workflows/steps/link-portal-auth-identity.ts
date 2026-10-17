import { Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

/**
 * Links a login (Medusa auth identity) to a rep as the `sales_rep` actor, which
 * is what makes a sign-in with it carry the rep's id.
 *
 * Medusa's own step for this refuses a login that has the key already, even
 * with a null value, and a login can never lose the key: updates merge the app
 * metadata. The login of a rep who was deleted keeps pointing at them, so the
 * next rep to use the email would be refused. Writing the key directly links
 * the new rep. Only called for a login that is not linked to a rep who still
 * exists: `ensurePortalAuthIdentityStep` decides that.
 */
export const linkPortalAuthIdentityStep = createStep(
  "link-portal-auth-identity",
  async (
    input: { auth_identity_id: string; sales_rep_id: string },
    { container }
  ) => {
    const auth = container.resolve(Modules.AUTH)
    const identity = await auth.retrieveAuthIdentity(input.auth_identity_id)
    const previous = (identity.app_metadata?.sales_rep_id as string | null) ?? null

    await auth.updateAuthIdentities({
      id: identity.id,
      app_metadata: { sales_rep_id: input.sales_rep_id },
    })

    return new StepResponse(null, { id: identity.id, previous })
  },
  async (prior, { container }) => {
    if (!prior) {
      return
    }
    // The key can't be removed, only set back
    await container.resolve(Modules.AUTH).updateAuthIdentities({
      id: prior.id,
      app_metadata: { sales_rep_id: prior.previous },
    })
  }
)
