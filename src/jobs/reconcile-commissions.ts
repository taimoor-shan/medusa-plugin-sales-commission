import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { orderIdsForPayments } from "../utils/orders-for-payments"
import { recordOrderCommissionWorkflow } from "../workflows/record-order-commission"
import { voidOrderCommissionWorkflow } from "../workflows/void-order-commission"
import { applyRefundToCommission } from "../utils/refunds"

const LOOKBACK_DAYS = 7

/**
 * Re-runs recording and voiding for payments captured, refunds made and
 * orders canceled since `since`. Both workflows are idempotent, so this only
 * fills in what a lost event (e.g. a restart mid-delivery) left out.
 */
export const reconcileCommissions = async (
  container: MedusaContainer,
  { since }: { since: Date }
) => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  const [{ data: captured }, { data: refunds }, { data: canceled }] =
    await Promise.all([
      query.graph({
        entity: "payment",
        fields: ["id"],
        filters: { captured_at: { $gte: since } },
      }),
      query.graph({
        entity: "refund",
        fields: ["payment_id"],
        filters: { created_at: { $gte: since } },
      }),
      query.graph({
        entity: "order",
        fields: ["id"],
        filters: { canceled_at: { $gte: since } },
      }),
    ])

  let recorded = 0
  for (const orderId of await orderIdsForPayments(
    container,
    captured.map((payment) => payment.id)
  )) {
    try {
      const { result } = await recordOrderCommissionWorkflow(container).run({
        input: { order_id: orderId },
      })
      recorded += result.length ? 1 : 0
    } catch (error) {
      logger.error(
        `[sales-commission] Reconcile: recording order ${orderId} failed: ${error.message}`
      )
    }
  }

  let voided = 0
  let reversed = 0
  for (const order of canceled) {
    try {
      const { result } = await voidOrderCommissionWorkflow(container).run({
        input: { order_id: order.id, reason: "order_canceled" },
      })
      voided += result?.length ? 1 : 0
    } catch (error) {
      logger.error(
        `[sales-commission] Reconcile: voiding order ${order.id} failed: ${error.message}`
      )
    }
  }
  for (const orderId of await orderIdsForPayments(
    container,
    refunds.map((refund) => refund.payment_id)
  )) {
    try {
      const result = await applyRefundToCommission(container, orderId)
      voided += result.voided ? 1 : 0
      reversed += result.reversed ? 1 : 0
    } catch (error) {
      logger.error(
        `[sales-commission] Reconcile: refund of order ${orderId} failed: ${error.message}`
      )
    }
  }

  return { recorded, voided, reversed }
}

export default async function reconcileCommissionsJob(
  container: MedusaContainer
) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const since = new Date(Date.now() - LOOKBACK_DAYS * 24 * 60 * 60 * 1000)

  const { recorded, voided, reversed } = await reconcileCommissions(container, { since })

  logger.info(
    `[sales-commission] Reconciled the last ${LOOKBACK_DAYS} days: ${recorded} orders recorded, ${voided} voided, ${reversed} part-refunded`
  )
}

export const config = {
  name: "reconcile-sales-commissions",
  schedule: "15 2 * * *",
}
