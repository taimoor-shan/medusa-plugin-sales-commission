import { randomBytes } from "crypto"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { classifyExistingLogin } from "../../lib/portal-login"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"
import { linkedRepExists } from "../../utils/portal-login"

const PROVIDER = "emailpass"

/** A password nobody sees: the rep sets their own with forgot-password */
const unknownPassword = () => randomBytes(32).toString("base64url")

/**
 * The login (Medusa auth identity) for a rep's email, created through the auth
 * module's own `register` with a random password nobody sees: the rep sets
 * their first password with Medusa's forgot-password flow, which proves they
 * own the mailbox.
 *
 * An existing login is reused when it belongs to an admin user or was already
 * linked to this rep. One that is linked to nothing, such as what Medusa
 * leaves behind when it deletes a customer or a registration that was never
 * finished, is taken over, but only after its password is replaced by one
 * nobody knows. Anyone can register a login for any email through Medusa's
 * public register routes without proving they own it, so whoever set the old
 * password must not get into the rep's portal. A login linked to a customer
 * account, or to anything else, is refused.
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
      const service: SalesCommissionModuleService = container.resolve(
        SALES_COMMISSION_MODULE
      )
      const kind = classifyExistingLogin(
        existing.app_metadata,
        sales_rep_id,
        await linkedRepExists(service, existing.app_metadata, sales_rep_id)
      )
      if (kind === "other_rep") {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `The login for ${email} already belongs to another sales rep`
        )
      }
      if (kind === "in_use") {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `${email} already has a login linked to another account on the shop (such as a customer account), so it can't be linked automatically. Use a different email for the rep`
        )
      }
      if (kind === "unclaimed") {
        // Not undone if a later step fails: the login has no owner either way
        const reset = await auth.updateProvider(PROVIDER, {
          entity_id: email,
          password: unknownPassword(),
        })
        if (!reset.success) {
          throw new MedusaError(
            MedusaError.Types.INVALID_DATA,
            reset.error ?? `Could not reset the old password for ${email}`
          )
        }
      }

      return new StepResponse(
        { auth_identity_id: existing.id, already_linked: kind === "linked" },
        { id: existing.id, created: false }
      )
    }

    const { success, authIdentity, error } = await auth.register(PROVIDER, {
      url: "",
      headers: {},
      query: {},
      protocol: "",
      body: { email, password: unknownPassword() },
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
