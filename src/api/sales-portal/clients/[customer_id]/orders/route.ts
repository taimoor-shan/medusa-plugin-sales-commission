import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import { SALES_COMMISSION_MODULE } from "../../../../../modules/sales-commission"
import SalesCommissionModuleService from "../../../../../modules/sales-commission/service"
import { clientDisplayName, toNumber } from "../../../helpers"
import { portalRep } from "../../../middlewares"
import { PortalPageParamsType } from "../../../validators"

/**
 * A client's paid orders: number, date, net value, currency and the rep's
 * commission. Answers 404 for a customer who isn't (or wasn't) the rep's
 * client, exactly as for one that doesn't exist.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const rep = portalRep(req)
  const customerId = req.params.customer_id
  const { limit, offset } = req.validatedQuery as PortalPageParamsType
  const service: SalesCommissionModuleService = req.scope.resolve(
    SALES_COMMISSION_MODULE
  )
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const [assignment] = await service.listClientAssignments(
    { sales_rep_id: rep.id, customer_id: customerId },
    { take: 1, select: ["id"] }
  )
  const [earned] = assignment
    ? []
    : await service.listCommissionEntries(
        { sales_rep_id: rep.id, customer_id: customerId, type: "direct" },
        { take: 1, select: ["id"] }
      )
  if (!assignment && !earned) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Client not found")
  }

  const [{ data: entries, metadata }, { data: customers }] = await Promise.all([
    query.graph({
      entity: "commission_entry",
      fields: [
        "order_display_id",
        "earned_at",
        "base_amount",
        "currency_code",
        "rate",
        "amount",
        "settlement_currency_code",
        "settlement_amount",
        "fx_rate",
        "voided_at",
      ],
      filters: { sales_rep_id: rep.id, customer_id: customerId, type: "direct" },
      pagination: { skip: offset, take: limit, order: { earned_at: "DESC" } },
    }),
    query.graph({
      entity: "customer",
      fields: ["company_name", "first_name", "last_name"],
      filters: { id: customerId },
    }),
  ])

  res.json({
    client_name: clientDisplayName(customers[0]),
    orders: entries.map((entry) => ({
      order_number: entry.order_display_id,
      paid_at: entry.earned_at,
      net_value: toNumber(entry.base_amount),
      currency_code: entry.currency_code,
      rate: toNumber(entry.rate),
      commission: toNumber(entry.amount),
      ...(entry.fx_rate
        ? {
            payout_currency_code: entry.settlement_currency_code,
            payout_commission: toNumber(entry.settlement_amount),
            fx_rate: toNumber(entry.fx_rate),
          }
        : {}),
      status: entry.voided_at ? "reversed" : "paid",
    })),
    count: metadata?.count ?? entries.length,
    offset,
    limit,
  })
}
