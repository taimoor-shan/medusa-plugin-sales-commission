import { MedusaError } from "@medusajs/framework/utils"
import SalesCommissionModuleService from "../../modules/sales-commission/service"

export const normalizeEmail = (email: string) => email.trim().toLowerCase()

/** Throws if another (non-deleted) rep already uses `email`. */
export const assertEmailAvailable = async (
  service: SalesCommissionModuleService,
  email: string,
  exceptSalesRepId?: string
) => {
  const [existing] = await service.listSalesReps(
    { email },
    { take: 1, select: ["id"] }
  )

  if (existing && existing.id !== exceptSalesRepId) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `A sales rep with email ${email} already exists`
    )
  }
}
