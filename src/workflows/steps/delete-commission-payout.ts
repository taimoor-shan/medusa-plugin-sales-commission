import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"

/**
 * Soft-deletes a payout recorded by mistake; the row stays in the database.
 * A bonus that was recorded with it goes too, so removing the payout puts
 * the balance back where it was.
 */
export const deleteCommissionPayoutStep = createStep(
  "delete-commission-payout",
  async ({ id }: { id: string }, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.retrieveCommissionPayout(id)
    const bonuses = await service.listCommissionAdjustments(
      { kind: "payout_bonus", source_id: id },
      { select: ["id"] }
    )
    const bonusIds = bonuses.map((bonus) => bonus.id)

    if (bonusIds.length) {
      await service.softDeleteCommissionAdjustments(bonusIds)
    }
    await service.softDeleteCommissionPayouts(id)

    return new StepResponse(id, { id, bonusIds })
  },
  async (removed, { container }) => {
    if (!removed) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.restoreCommissionPayouts(removed.id)
    if (removed.bonusIds.length) {
      await service.restoreCommissionAdjustments(removed.bonusIds)
    }
  }
)
