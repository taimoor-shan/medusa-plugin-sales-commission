import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { FX_BASE, FX_QUOTE } from "../lib/fx"
import { PendingLine, pendingLines } from "../lib/pending"
import { SALES_COMMISSION_MODULE } from "../modules/sales-commission"
import SalesCommissionModuleService from "../modules/sales-commission/service"
import { orderClientName } from "./client-name"

/** How far back an unpaid order still counts as expected. Make.com cancels unpaid orders long before. */
export const PENDING_DAYS = 21

type PaymentRow = { captured_at: string | Date | null; canceled_at: string | Date | null }

const isFullyCaptured = (order: { payment_collections?: any[] | null }) => {
  const payments = (order.payment_collections ?? [])
    .flatMap((collection) => collection?.payments ?? [])
    .filter((payment): payment is PaymentRow => !!payment && !payment.canceled_at)

  return payments.length > 0 && payments.every((payment) => payment.captured_at)
}

/**
 * What the unpaid orders of assigned clients would earn if they were paid
 * now. Nothing is stored: it is worked out from the orders as they are, so it
 * moves with them. Optionally for one rep.
 */
export const loadPendingLines = async (
  container: MedusaContainer,
  { salesRepId }: { salesRepId?: string } = {}
): Promise<PendingLine[]> => {
  const service: SalesCommissionModuleService = container.resolve(
    SALES_COMMISSION_MODULE
  )
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const assignments = await service.listClientAssignments({})
  if (!assignments.length) {
    return []
  }
  const repIds = [...new Set(assignments.map((row) => row.sales_rep_id))]

  const [{ data: orders }, referrals, reps, [latestRate]] = await Promise.all([
    query.graph({
      entity: "order",
      fields: [
        "id",
        "display_id",
        "created_at",
        "canceled_at",
        "status",
        "email",
        "currency_code",
        "customer_id",
        "item_total",
        "item_tax_total",
        "customer.email",
        "customer.company_name",
        "customer.first_name",
        "customer.last_name",
        "payment_collections.payments.captured_at",
        "payment_collections.payments.canceled_at",
      ],
      filters: {
        customer_id: [...new Set(assignments.map((row) => row.customer_id))],
        created_at: { $gte: new Date(Date.now() - PENDING_DAYS * 86_400_000) },
      },
    }),
    service.listRepReferrals({ referred_sales_rep_id: repIds }),
    service.listSalesReps(
      { id: repIds },
      { select: ["id", "payout_currency_code"] }
    ),
    service.listFxRates(
      { base_currency_code: FX_BASE, quote_currency_code: FX_QUOTE },
      { order: { rate_date: "DESC" }, take: 1 }
    ),
  ])

  const unpaid = orders.filter(
    (order) =>
      order.customer_id &&
      !order.canceled_at &&
      order.status !== "canceled" &&
      !isFullyCaptured(order)
  )
  if (!unpaid.length) {
    return []
  }
  const recorded = new Set(
    (
      await service.listCommissionEntries(
        { order_id: unpaid.map((order) => order.id) },
        { select: ["order_id"] }
      )
    ).map((entry) => entry.order_id)
  )

  const lines = pendingLines({
    orders: unpaid
      .filter((order) => !recorded.has(order.id))
      .map((order) => ({
        id: order.id,
        display_id: order.display_id!,
        created_at: order.created_at!,
        currency_code: order.currency_code,
        customer_id: order.customer_id!,
        client_name: orderClientName(order as any),
        item_total: order.item_total as number,
        item_tax_total: order.item_tax_total as number,
      })),
    assignments,
    referrals,
    payoutCurrencies: new Map(
      reps.map((rep) => [rep.id, rep.payout_currency_code?.toLowerCase() ?? null])
    ),
    eurRate: latestRate ? Number(latestRate.rate) : null,
    now: new Date(),
    timezone: service.getOptions().timezone,
  })

  return salesRepId
    ? lines.filter((line) => line.sales_rep_id === salesRepId)
    : lines
}
