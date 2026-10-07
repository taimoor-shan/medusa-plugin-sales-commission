import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { partialRefundOffsets } from "../../lib/partial-refund"
import { toPeriod } from "../../lib/period"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"
import { orderLockKey, withLock } from "../../utils/locks"

export type VoidReason = "order_canceled" | "order_refunded"

export type VoidOrderCommissionStepInput = {
  order_id: string
  reason: VoidReason
  voided_at: Date
}

/**
 * Marks the order's live entries void. They stay on record; the report
 * reverses them in the month of the void if that is a later month. The void
 * takes back each entry in full, so what partial refunds took back earlier is
 * given back with offsetting adjustments, and nothing is taken twice.
 */
export const voidOrderCommissionStep = createStep(
  "void-order-commission",
  async (input: VoidOrderCommissionStepInput, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )

    const done = await withLock(container, orderLockKey(input.order_id), async () => {
      const live = await service.listCommissionEntries({
        order_id: input.order_id,
        voided_at: null,
      })
      if (!live.length) {
        return null
      }

      const voidPeriod = toPeriod(input.voided_at, service.getOptions().timezone)
      const voided = await service.updateCommissionEntries(
        live.map((entry) => ({
          id: entry.id,
          voided_at: input.voided_at,
          void_period: voidPeriod,
          void_reason: input.reason,
        }))
      )

      const offsets = partialRefundOffsets({
        entries: live,
        previous: await service.listCommissionAdjustments({
          kind: "partial_refund",
          source_id: live.map((entry) => entry.id),
        }),
        why: input.reason,
      })
      const adjustments = offsets.length
        ? await service.createCommissionAdjustments(
            offsets.map((offset) => ({
              ...offset,
              period: voidPeriod,
              created_by: null,
            }))
          )
        : []

      return {
        voided,
        entryIds: live.map((entry) => entry.id),
        adjustmentIds: adjustments.map((adjustment) => adjustment.id),
      }
    })
    if (!done) {
      return new StepResponse([], { entryIds: [] as string[], adjustmentIds: [] as string[] })
    }

    return new StepResponse(done.voided, {
      entryIds: done.entryIds,
      adjustmentIds: done.adjustmentIds,
    })
  },
  async (undo, { container }) => {
    if (!undo?.entryIds.length) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.updateCommissionEntries(
      undo.entryIds.map((id) => ({
        id,
        voided_at: null,
        void_period: null,
        void_reason: null,
      }))
    )
    if (undo.adjustmentIds.length) {
      await service.deleteCommissionAdjustments(undo.adjustmentIds)
    }
  }
)
