import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { FX_BASE, FX_QUOTE } from "../../../../lib/fx"
import { SALES_COMMISSION_MODULE } from "../../../../modules/sales-commission"
import SalesCommissionModuleService from "../../../../modules/sales-commission/service"
import { addFxRateWorkflow } from "../../../../workflows/add-fx-rate"
import { AdminAddFxRateType } from "../validators"

/** The latest euro-forint rates, newest first, and whether the ECB is fetched automatically. */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const service: SalesCommissionModuleService = req.scope.resolve(
    SALES_COMMISSION_MODULE
  )
  const rates = await service.listFxRates(
    { base_currency_code: FX_BASE, quote_currency_code: FX_QUOTE },
    { order: { rate_date: "DESC" }, take: 30 }
  )

  res.json({
    base_currency_code: FX_BASE,
    quote_currency_code: FX_QUOTE,
    auto_fetch: service.getOptions().fx_auto_fetch !== false,
    rates: rates.map((row) => ({
      rate_date: row.rate_date,
      rate: Number(row.rate),
      source: row.source,
    })),
  })
}

/** Adds a rate for one day by hand. A day that has one can't be changed. */
export async function POST(
  req: AuthenticatedMedusaRequest<AdminAddFxRateType>,
  res: MedusaResponse
) {
  const { result } = await addFxRateWorkflow(req.scope).run({
    input: { ...req.validatedBody, created_by: req.auth_context.actor_id },
  })

  res.json({
    rate: {
      rate_date: result.rate_date,
      rate: Number(result.rate),
      source: result.source,
    },
  })
}
