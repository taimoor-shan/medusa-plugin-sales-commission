import { z } from "@medusajs/framework/zod"
import { createFindParams } from "@medusajs/medusa/api/utils/validators"

export const AdminGetSalesRepsParams = createFindParams({
  limit: 50,
  offset: 0,
}).extend({
  q: z.string().optional(),
  is_active: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
})
export type AdminGetSalesRepsParamsType = z.infer<typeof AdminGetSalesRepsParams>

const email = z.string().trim().pipe(z.email())

/** The currencies a rep can be paid in */
const payoutCurrency = z
  .string()
  .transform((code) => code.toLowerCase())
  .pipe(z.enum(["eur", "huf"]))

/** Percent a client who joins through the rep's link is credited at; null switches the link off */
const clientRate = z.number().min(0).max(100)

export const AdminCreateSalesRep = z.object({
  name: z.string().trim().min(1),
  email,
  phone: z.string().trim().nullish(),
  notes: z.string().nullish(),
  payout_currency_code: payoutCurrency.nullish(),
  default_client_rate: clientRate.nullish(),
})
export type AdminCreateSalesRepType = z.infer<typeof AdminCreateSalesRep>

export const AdminUpdateSalesRep = z.object({
  name: z.string().trim().min(1).optional(),
  email: email.optional(),
  phone: z.string().trim().nullish(),
  notes: z.string().nullish(),
  is_active: z.boolean().optional(),
  payout_currency_code: payoutCurrency.nullish(),
  default_client_rate: clientRate.nullish(),
})
export type AdminUpdateSalesRepType = z.infer<typeof AdminUpdateSalesRep>

/**
 * What the owner can change on a rep's business card. Only the size of the
 * address and the region is guarded here; the module checks the address and
 * the phone with a reason the admin can show.
 */
export const AdminUpdateSalesRepCard = z.object({
  enabled: z.boolean().optional(),
  slug: z.string().trim().max(200).nullish(),
  title: z.string().trim().max(80).nullish(),
  region: z.string().trim().max(120).nullish(),
  whatsapp: z.boolean().optional(),
})
export type AdminUpdateSalesRepCardType = z.infer<
  typeof AdminUpdateSalesRepCard
>

export const AdminUploadSalesRepContract = z.object({
  file_name: z.string().trim().min(1).max(255),
  mime_type: z.string(),
  content_base64: z.string(),
})
export type AdminUploadSalesRepContractType = z.infer<
  typeof AdminUploadSalesRepContract
>

export const AdminSetRepReferral = z.object({
  referrer_sales_rep_id: z.string().min(1),
  level2_rate: z.number().min(0).max(100),
})
export type AdminSetRepReferralType = z.infer<typeof AdminSetRepReferral>
