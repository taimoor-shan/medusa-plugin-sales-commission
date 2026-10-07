import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { CommissionEntryDraft } from "../../lib/commission"
import { convertAmount } from "../../lib/fx"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"
import { resolveFxRate } from "../../utils/fx"

/**
 * Converts each entry into the currency its rep is paid in, once, at the
 * rate of the day it was earned, and stores the rate on the entry. Reps
 * without a payout currency keep the order's currency. Fails, and records
 * nothing, if no rate is available; the nightly reconcile tries again.
 */
export const convertCommissionEntriesStep = createStep(
  "convert-commission-entries",
  async (drafts: CommissionEntryDraft[], { container }) => {
    if (!drafts.length) {
      return new StepResponse<CommissionEntryDraft[]>([])
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    const reps = await service.listSalesReps(
      { id: [...new Set(drafts.map((draft) => draft.sales_rep_id))] },
      { select: ["id", "payout_currency_code"] }
    )
    const payoutCurrency = new Map(
      reps.map((rep) => [rep.id, rep.payout_currency_code?.toLowerCase() ?? null])
    )

    const converted: CommissionEntryDraft[] = []
    for (const draft of drafts) {
      const settlement = payoutCurrency.get(draft.sales_rep_id) ?? draft.currency_code
      const fx = await resolveFxRate(container, {
        from: draft.currency_code,
        to: settlement,
        at: draft.earned_at,
      })

      converted.push({
        ...draft,
        settlement_currency_code: settlement,
        settlement_amount: fx
          ? convertAmount({ amount: draft.amount, rate: fx.rate, to: settlement })
          : draft.amount,
        fx_rate: fx?.rate ?? null,
        fx_rate_date: fx?.rate_date ?? null,
        fx_source: fx?.source ?? null,
      })
    }

    return new StepResponse(converted)
  }
)
