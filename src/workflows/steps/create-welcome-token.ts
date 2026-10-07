import {
  ContainerRegistrationKeys,
  generateJwtToken,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

const PROVIDER = "emailpass"
const WELCOME_TOKEN_DAYS = 7

/**
 * A link token a new rep uses to set their first password. It is a Medusa
 * reset-password token, used by the same page and consumed once by the same
 * route, but good for a week instead of 15 minutes, because the rep may open
 * the welcome email days after the owner approved. A rep whose link has run
 * out asks for a new one with forgot-password.
 */
export const createWelcomeTokenStep = createStep(
  "create-welcome-token",
  async ({ email }: { email: string }, { container }) => {
    const auth = container.resolve(Modules.AUTH)
    const { http } = container.resolve(
      ContainerRegistrationKeys.CONFIG_MODULE
    ).projectConfig

    const ttl_seconds = WELCOME_TOKEN_DAYS * 24 * 60 * 60
    const { jti, expires_at } = await auth.createPasswordResetToken({
      provider: PROVIDER,
      entity_id: email,
      ttl_seconds,
    })
    if (!http.jwtSecret) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "The JWT secret isn't configured"
      )
    }

    const token = generateJwtToken(
      {
        entity_id: email,
        provider: PROVIDER,
        actor_type: "sales_rep",
        purpose: "reset",
      },
      {
        secret: http.jwtSecret,
        expiresIn: `${ttl_seconds}s`,
        jwtOptions: { ...http.jwtOptions, jwtid: jti },
      }
    )

    return new StepResponse(
      { token, expires_at: new Date(expires_at).toISOString() },
      { jti, email }
    )
  },
  async (prior, { container }) => {
    if (!prior) {
      return
    }
    try {
      await container.resolve(Modules.AUTH).consumePasswordResetToken({
        jti: prior.jti,
        provider: PROVIDER,
        entity_id: prior.email,
      })
    } catch {
      // Already consumed: nothing left to undo
    }
  }
)
