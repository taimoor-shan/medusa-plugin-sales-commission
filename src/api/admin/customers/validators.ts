import { z } from "@medusajs/framework/zod"

export const AdminAssignClient = z.object({
  sales_rep_id: z.string().min(1),
  commission_rate: z.number().min(0).max(100),
})
export type AdminAssignClientType = z.infer<typeof AdminAssignClient>
