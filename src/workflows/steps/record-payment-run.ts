import {
  generateEntityId,
  MedusaError,
} from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { allLines } from "../../lib/report"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"
import { loadAllHistory, loadApprovedThrough } from "../../utils/period-activity"
import { draftPayout } from "../../utils/payouts"

export type RecordPaymentRunStepInput = {
  items: { sales_rep_id: string; currency_code: string; amount: number }[]
  paid_at: Date
  reference?: string | null
  created_by?: string | null
}

const invalid = (message: string) =>
  new MedusaError(MedusaError.Types.INVALID_DATA, message)

/**
 * Records the transfers of one payment run together, one payout per rep and
 * currency, all or nothing. Each keeps what was payable when it was made.
 */
export const recordPaymentRunStep = createStep(
  "record-payment-run",
  async (input: RecordPaymentRunStepInput, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    if (!input.items.length) {
      throw invalid("Choose at least one payout")
    }
    const keys = input.items.map(
      (item) => `${item.sales_rep_id}:${item.currency_code.toLowerCase()}`
    )
    if (new Set(keys).size !== keys.length) {
      throw invalid("A payment run has one payout per rep and currency")
    }

    const [history, approvedThrough, reps] = await Promise.all([
      loadAllHistory(container),
      loadApprovedThrough(container),
      service.listSalesReps({ id: input.items.map((item) => item.sales_rep_id) }),
    ])
    const lines = allLines(history)
    const repById = new Map(reps.map((rep) => [rep.id, rep]))
    const runId = generateEntityId(undefined, "scrun")

    const drafts = input.items.map((item) => {
      const rep = repById.get(item.sales_rep_id)
      if (!rep) {
        throw new MedusaError(
          MedusaError.Types.NOT_FOUND,
          `Sales rep ${item.sales_rep_id} was not found`
        )
      }

      return draftPayout({
        rep,
        input: {
          ...item,
          paid_at: input.paid_at,
          reference: input.reference,
          created_by: input.created_by,
          run_id: runId,
        },
        lines,
        approvedThrough,
        timezone: service.getOptions().timezone,
      }).payout
    })

    const payouts = await service.createCommissionPayouts(drafts)

    return new StepResponse(
      { run_id: runId, payouts },
      payouts.map((payout) => payout.id)
    )
  },
  async (payoutIds, { container }) => {
    if (!payoutIds?.length) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.deleteCommissionPayouts(payoutIds)
  }
)
