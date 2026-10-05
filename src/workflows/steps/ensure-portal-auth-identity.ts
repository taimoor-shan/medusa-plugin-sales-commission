import { randomBytes } from "crypto"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

const PROVIDER = "emailpass"

/**
 * The login (Medusa auth identity) for a rep's email, created through the auth
 * module's own `register` with a random password nobody sees: the rep sets
 * their first password with Medusa's forgot-password flow, which proves they
 * own the mailbox.
 *
 * An existing login is only reused when it belongs to an admin user or was
 * already linked to this rep. Anyone can register a login for any email
 * through Medusa's public register routes without proving they own it, so any
 * other existing login could have been set up by someone else.
 */
export const ensurePortalAuthIdentityStep = createStep(
  "ensure-portal-auth-identity",
  async (
    { email, sales_rep_id }: { email: string; sales_rep_id: string },
    { container }
  ) => {
    const auth = container.resolve(Modules.AUTH)

    const [existing] = await auth.listAuthIdentities(
      { provider_identities: { provider: PROVIDER, entity_id: email } },
      { take: 1 }
    )
    if (existing) {
      const linkedRepId = existing.app_metadata?.sales_rep_id
      if (linkedRepId && linkedRepId !== sales_rep_id) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `The login for ${email} already belongs to another sales rep`
        )
      }
      if (!linkedRepId && !existing.app_metadata?.user_id) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `${email} already has a login on the shop (a customer account or an earlier registration), so it can't be linked automatically. Use a different email for the rep`
        )
      }

      return new StepResponse(
        { auth_identity_id: existing.id, already_linked: !!linkedRepId },
        { id: existing.id, created: false }
      )
    }

    const { success, authIdentity, error } = await auth.register(PROVIDER, {
      url: "",
      headers: {},
      query: {},
      protocol: "",
      body: { email, password: randomBytes(32).toString("base64url") },
    })
    if (!success || !authIdentity) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        error ?? `Could not create a login for ${email}`
      )
    }

    return new StepResponse(
      { auth_identity_id: authIdentity.id, already_linked: false },
      { id: authIdentity.id, created: true }
    )
  },
  async (prior, { container }) => {
    if (!prior?.created) {
      return
    }
    await container.resolve(Modules.AUTH).deleteAuthIdentities([prior.id])
  }
)
