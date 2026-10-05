import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  CommissionEntryDraft,
  computeCommissionEntries,
} from "../../lib/commission"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"

type PaymentRow = {
  id: string
  captured_at: string | Date | null
  canceled_at: string | Date | null
}

/** Company name, else the person's name, else the email. */
const clientName = (order: any): string =>
  order.customer?.company_name?.trim() ||
  [order.customer?.first_name, order.customer?.last_name]
    .filter(Boolean)
    .join(" ")
    .trim() ||
  order.customer?.email ||
  order.email ||
  ""

/**
 * The entries a paid order should earn, or none when it is already recorded,
 * canceled, not fully captured, or its customer had no rep when it was placed.
 */
export const computeOrderCommissionStep = createStep(
  "compute-order-commission",
  async ({ order_id }: { order_id: string }, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    const none = () => new StepResponse<CommissionEntryDraft[]>([])

    const recorded = await service.listCommissionEntries(
      { order_id },
      { take: 1, select: ["id"] }
    )
    if (recorded.length) {
      return none()
    }

    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const {
      data: [order],
    } = await query.graph({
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
        "payment_collections.payments.id",
        "payment_collections.payments.captured_at",
        "payment_collections.payments.canceled_at",
      ],
      filters: { id: order_id },
    })
    if (
      !order?.customer_id ||
      order.canceled_at ||
      order.status === "canceled"
    ) {
      return none()
    }

    const payments = (order.payment_collections ?? [])
      .flatMap((collection) => collection?.payments ?? [])
      .filter((payment): payment is PaymentRow => !!payment && !payment.canceled_at)
    if (!payments.length || payments.some((payment) => !payment.captured_at)) {
      return none()
    }
    const lastPayment = payments.reduce((latest, payment) =>
      new Date(payment.captured_at!) > new Date(latest.captured_at!)
        ? payment
        : latest
    )

    const assignments = await service.listClientAssignments({
      customer_id: order.customer_id,
    })
    const repIds = [...new Set(assignments.map((a) => a.sales_rep_id))]
    const referrals = repIds.length
      ? await service.listRepReferrals({ referred_sales_rep_id: repIds })
      : []

    return new StepResponse(
      computeCommissionEntries({
        order: {
          id: order.id,
          display_id: order.display_id!,
          created_at: order.created_at!,
          currency_code: order.currency_code,
          customer_id: order.customer_id,
          client_name: clientName(order),
          item_total: order.item_total as number,
          item_tax_total: order.item_tax_total as number,
        },
        assignments,
        referrals,
        earnedAt: new Date(lastPayment.captured_at!),
        timezone: service.getOptions().timezone,
        paymentId: lastPayment.id,
      })
    )
  }
)
