import { z } from "@medusajs/framework/zod"

export const PortalPeriodParams = z.object({
  period: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use a month in the form YYYY-MM")
    .optional(),
})

export const PortalPageParams = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
})
export type PortalPageParamsType = z.infer<typeof PortalPageParams>

const email = z.string().trim().pipe(z.email())

/**
 * A rep's invitation of someone to join. `locale` is the portal's language,
 * for the emails; one we don't recognise is ignored rather than refused.
 */
export const PortalInviteRecruit = z.object({
  name: z.string().trim().min(1).max(120),
  email,
  note: z.string().trim().max(500).nullish(),
  locale: z.string().max(64).nullish(),
})
export type PortalInviteRecruitType = z.infer<typeof PortalInviteRecruit>

export const PortalResendInvite = z.object({
  locale: z.string().max(64).nullish(),
})
export type PortalResendInviteType = z.infer<typeof PortalResendInvite>
