import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { partialRefundAdjustments } from "../../lib/partial-refund"
import { toPeriod } from "../../lib/period"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"
import { orderLockKey, withLock } from "../../utils/locks"

export type ReversePartialRefundStepInput = {
  order_id: string
  /** The share of the order's captured amount refunded so far, above 0 and below 1 */
  share: number
}

/**
 * Takes back the refunded share of an order's commission, from the entries the
 * order earned, with an adjustment per entry in the current month. Past months
 * never change: a commission that was already paid is netted against the
 * next payout. Running it again for the same refunds adds nothing.
 */
export const reversePartialRefundStep = createStep(
  "reverse-partial-refund",
  async (input: ReversePartialRefundStepInput, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )

    const created = await withLock(container, orderLockKey(input.order_id), async () => {
      const live = await service.listCommissionEntries({
        order_id: input.order_id,
        voided_at: null,
      })
      if (!live.length) {
        return []
      }

      const previous = await service.listCommissionAdjustments({
        kind: "partial_refund",
        source_id: live.map((entry) => entry.id),
      })
      const drafts = partialRefundAdjustments({
        entries: live,
        share: input.share,
        previous,
      })
      if (!drafts.length) {
        return []
      }

      const period = toPeriod(new Date(), service.getOptions().timezone)
      return service.createCommissionAdjustments(
        drafts.map((draft) => ({ ...draft, period, created_by: null }))
      )
    })

    return new StepResponse(
      created,
      created.map((adjustment) => adjustment.id)
    )
  },
  async (adjustmentIds, { container }) => {
    if (!adjustmentIds?.length) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.deleteCommissionAdjustments(adjustmentIds)
  }
)
