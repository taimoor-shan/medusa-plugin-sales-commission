import { z } from "@medusajs/framework/zod"

const period = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use a month in the form YYYY-MM")

export const AdminCreateCommissionAdjustment = z.object({
  currency_code: z.string().length(3),
  amount: z.number(),
  period: z.string(),
  reason: z.string(),
  order_id: z.string().nullish(),
})
export type AdminCreateCommissionAdjustmentType = z.infer<
  typeof AdminCreateCommissionAdjustment
>

export const AdminCreateCommissionPayout = z.object({
  currency_code: z.string().length(3),
  amount: z.number(),
  period: z.string(),
  paid_at: z.coerce.date(),
  reference: z.string().nullish(),
})
export type AdminCreateCommissionPayoutType = z.infer<
  typeof AdminCreateCommissionPayout
>

export const AdminCommissionPeriodParams = z.object({
  period: period.optional(),
  format: z.enum(["json", "csv"]).optional(),
})
export type AdminCommissionPeriodParamsType = z.infer<
  typeof AdminCommissionPeriodParams
>
