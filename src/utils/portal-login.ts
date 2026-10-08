import SalesCommissionModuleService from "../modules/sales-commission/service"

/**
 * Whether the rep a login is linked to still exists. A login keeps the link to
 * a rep that was deleted, and that link must not keep the email from the next
 * rep who uses it. True when the login isn't linked to another rep at all.
 */
export const linkedRepExists = async (
  service: SalesCommissionModuleService,
  appMetadata: Record<string, unknown> | null | undefined,
  salesRepId: string
): Promise<boolean> => {
  const linked = appMetadata?.sales_rep_id
  if (typeof linked !== "string" || !linked || linked === salesRepId) {
    return true
  }

  const [rep] = await service.listSalesReps(
    { id: linked },
    { take: 1, select: ["id"] }
  )

  return !!rep
}
