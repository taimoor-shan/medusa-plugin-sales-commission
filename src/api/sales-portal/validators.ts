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
