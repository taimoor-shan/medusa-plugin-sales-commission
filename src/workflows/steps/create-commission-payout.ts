import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { currencyDecimals, hasValidPrecision, isCurrencyCode } from "../../lib/money"
import { isPeriod } from "../../lib/period"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"

export type CreateCommissionPayoutStepInput = {
  sales_rep_id: string
  currency_code: string
  amount: number
  period: string
  paid_at: Date
  reference?: string | null
  created_by?: string | null
}

const invalid = (message: string) =>
  new MedusaError(MedusaError.Types.INVALID_DATA, message)

/** Records a bank transfer made outside the system, against a month. */
export const createCommissionPayoutStep = createStep(
  "create-commission-payout",
  async (input: CreateCommissionPayoutStepInput, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.retrieveSalesRep(input.sales_rep_id)

    if (!(input.amount > 0)) {
      throw invalid("A payout must be more than zero")
    }
    if (!isCurrencyCode(input.currency_code)) {
      throw invalid(`${input.currency_code} is not a currency code (use EUR or HUF)`)
    }
    if (!hasValidPrecision(input.amount, input.currency_code)) {
      throw invalid(
        `${input.currency_code.toUpperCase()} amounts can have at most ${currencyDecimals(input.currency_code)} decimals`
      )
    }
    if (!isPeriod(input.period)) {
      throw invalid(`${input.period} is not a month (YYYY-MM)`)
    }
    if (Number.isNaN(new Date(input.paid_at).getTime())) {
      throw invalid("A payout needs a valid payment date")
    }

    const payout = await service.createCommissionPayouts({
      ...input,
      currency_code: input.currency_code.toLowerCase(),
      reference: input.reference?.trim() || null,
      created_by: input.created_by ?? null,
    })

    return new StepResponse(payout, payout.id)
  },
  async (payoutId, { container }) => {
    if (!payoutId) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.deleteCommissionPayouts(payoutId)
  }
)
