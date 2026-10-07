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
  /** The month it was paid in; the month of `paid_at` when left out */
  period: z.string().nullish(),
  paid_at: z.coerce.date(),
  reference: z.string().nullish(),
  /** Record what is paid above the payable amount as a bonus, for this reason */
  bonus_reason: z.string().nullish(),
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

export const AdminAddFxRate = z.object({
  rate_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date in the form YYYY-MM-DD"),
  rate: z.number().positive(),
})
export type AdminAddFxRateType = z.infer<typeof AdminAddFxRate>

export const AdminApproveCommissionPeriods = z.object({
  through: period,
})
export type AdminApproveCommissionPeriodsType = z.infer<
  typeof AdminApproveCommissionPeriods
>

export const AdminRecordPaymentRun = z.object({
  items: z
    .array(
      z.object({
        sales_rep_id: z.string().min(1),
        currency_code: z.string().length(3),
        amount: z.number().positive(),
      })
    )
    .min(1),
  paid_at: z.coerce.date(),
  reference: z.string().nullish(),
})
export type AdminRecordPaymentRunType = z.infer<typeof AdminRecordPaymentRun>
