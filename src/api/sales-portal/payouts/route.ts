import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { toNumber } from "../helpers"
import { portalRep } from "../middlewares"

/** The rep's payout history: date, amount, currency, reference. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data: payouts } = await query.graph({
    entity: "commission_payout",
    fields: ["period", "paid_at", "amount", "currency_code", "reference"],
    filters: { sales_rep_id: portalRep(req).id },
    pagination: { order: { paid_at: "DESC" } },
  })

  res.json({
    payouts: payouts.map((payout) => ({
      paid_at: payout.paid_at,
      period: payout.period,
      amount: toNumber(payout.amount),
      currency_code: payout.currency_code,
      reference: payout.reference ?? null,
    })),
  })
}
