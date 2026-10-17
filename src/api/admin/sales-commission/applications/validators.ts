import { z } from "@medusajs/framework/zod"

/** The currencies a rep can be paid in */
const payoutCurrency = z
  .string()
  .transform((code) => code.toLowerCase())
  .pipe(z.enum(["eur", "huf"]))

export const AdminListApplications = z.object({
  /** What to list; "applied" is what is waiting for the owner */
  status: z
    .enum(["applied", "approved", "declined", "invited", "canceled", "all"])
    .default("applied"),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
})
export type AdminListApplicationsType = z.infer<typeof AdminListApplications>

export const AdminApproveApplication = z.object({
  /** Percent of the recruit's clients' net sales the recruiter earns */
  level2_rate: z.number().min(0).max(100),
  /** Months Level 2 lasts from today; null or left out means until the owner ends it */
  level2_months: z.number().int().min(1).max(120).nullish(),
  payout_currency_code: payoutCurrency.nullish(),
  /** Percent clients who join through the new rep's link are credited at; left out switches the link off until the owner sets one */
  client_rate: z.number().min(0).max(100).nullish(),
  contract: z
    .object({
      file_name: z.string().trim().min(1).max(255),
      mime_type: z.string(),
      content_base64: z.string(),
    })
    .nullish(),
})
export type AdminApproveApplicationType = z.infer<typeof AdminApproveApplication>

export const AdminDeclineApplication = z.object({
  /** Stays with the owner: the candidate and the recruiter aren't told it */
  reason: z.string().trim().min(1).max(500),
})
export type AdminDeclineApplicationType = z.infer<typeof AdminDeclineApplication>
