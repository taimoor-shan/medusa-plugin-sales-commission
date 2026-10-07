import { z } from "@medusajs/framework/zod"

/** The currencies a rep can ask to be paid in */
const payoutCurrency = z
  .string()
  .transform((code) => code.toLowerCase())
  .pipe(z.enum(["eur", "huf"]))

/** What a candidate fills in on their invite page. The email is the invite's, never theirs to change. */
export const ApplyToInvite = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(40).nullish(),
  company: z.string().trim().max(160).nullish(),
  requested_currency_code: payoutCurrency.nullish(),
  accept_terms: z.literal(true, { error: "You need to accept the terms to apply" }),
})
export type ApplyToInviteType = z.infer<typeof ApplyToInvite>
