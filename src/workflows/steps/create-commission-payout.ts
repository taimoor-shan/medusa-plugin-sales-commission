import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { toPeriod } from "../../lib/period"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"
import { loadRepHistory, loadApprovedThrough } from "../../utils/period-activity"
import { draftPayout, PayoutInput } from "../../utils/payouts"
import { allLines } from "../../lib/report"

export type CreateCommissionPayoutStepInput = PayoutInput & {
  /**
   * Record what is paid above the payable amount as a bonus, for this reason,
   * instead of as an advance to recover
   */
  bonus_reason?: string | null
}

/**
 * Records a bank transfer made outside the system. It counts against what is
 * payable, whichever month that was earned in.
 */
export const createCommissionPayoutStep = createStep(
  "create-commission-payout",
  async (input: CreateCommissionPayoutStepInput, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    const rep = await service.retrieveSalesRep(input.sales_rep_id)
    const [history, approvedThrough] = await Promise.all([
      loadRepHistory(container, rep.id),
      loadApprovedThrough(container),
    ])
    const { timezone } = service.getOptions()

    const { payout: draft, excess } = draftPayout({
      rep,
      input,
      lines: allLines(history),
      approvedThrough,
      timezone,
    })

    const bonusReason = input.bonus_reason?.trim()
    if (bonusReason && excess <= 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "This payout is not above what is payable, so there is no bonus to record"
      )
    }

    const payout = await service.createCommissionPayouts(draft)
    const bonus = bonusReason
      ? await service.createCommissionAdjustments({
          sales_rep_id: rep.id,
          currency_code: draft.currency_code,
          amount: excess,
          period: toPeriod(new Date(), timezone),
          reason: `Bonus paid with a payout: ${bonusReason}`,
          kind: "payout_bonus",
          source_id: payout.id,
          created_by: draft.created_by,
        })
      : null

    return new StepResponse(payout, {
      payout_id: payout.id,
      bonus_id: bonus?.id ?? null,
    })
  },
  async (created, { container }) => {
    if (!created) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    if (created.bonus_id) {
      await service.deleteCommissionAdjustments(created.bonus_id)
    }
    await service.deleteCommissionPayouts(created.payout_id)
  }
)
