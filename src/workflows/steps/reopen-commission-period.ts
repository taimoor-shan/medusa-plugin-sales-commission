import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"

/**
 * Undoes the latest approval. Only the latest can be undone, and only while no
 * payout has been recorded since: a payout made on the strength of an
 * approval would otherwise look like an advance.
 */
export const reopenCommissionPeriodStep = createStep(
  "reopen-commission-period",
  async (_: void, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    const [latest] = await service.listPeriodApprovals(
      {},
      { order: { period: "DESC" }, take: 1 }
    )
    if (!latest) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        "No month is approved"
      )
    }

    const [later] = await service.listCommissionPayouts(
      { created_at: { $gte: latest.approved_at } },
      { take: 1, select: ["id"] }
    )
    if (later) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Payouts were recorded after ${latest.period} was approved. Remove them first, then reopen the month`
      )
    }

    await service.softDeletePeriodApprovals(latest.id)

    return new StepResponse(latest, latest.id)
  },
  async (id, { container }) => {
    if (!id) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.restorePeriodApprovals(id)
  }
)
