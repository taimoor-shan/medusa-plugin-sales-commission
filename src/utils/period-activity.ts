import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { AdjustmentRow, EntryRow, PayoutRow } from "../lib/report"

const ENTRY_FIELDS = [
  "id",
  "sales_rep_id",
  "type",
  "order_id",
  "order_display_id",
  "customer_id",
  "source_sales_rep_id",
  "client_name",
  "currency_code",
  "base_amount",
  "rate",
  "amount",
  "earned_at",
  "period",
  "voided_at",
  "void_period",
  "void_reason",
]

/**
 * Everything that moves a month's balance: entries earned or voided in the
 * month, and the month's adjustments and payouts. Optionally for one rep.
 */
export const loadPeriodActivity = async (
  container: MedusaContainer,
  { period, salesRepId }: { period: string; salesRepId?: string }
): Promise<{
  entries: EntryRow[]
  adjustments: AdjustmentRow[]
  payouts: PayoutRow[]
}> => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const ofRep = salesRepId ? { sales_rep_id: salesRepId } : {}

  const [earned, voided, adjustments, payouts] = await Promise.all([
    query.graph({
      entity: "commission_entry",
      fields: ENTRY_FIELDS,
      filters: { ...ofRep, period },
    }),
    query.graph({
      entity: "commission_entry",
      fields: ENTRY_FIELDS,
      filters: { ...ofRep, void_period: period },
    }),
    query.graph({
      entity: "commission_adjustment",
      fields: [
        "id",
        "sales_rep_id",
        "currency_code",
        "amount",
        "period",
        "reason",
        "order_id",
        "created_at",
        "created_by",
      ],
      filters: { ...ofRep, period },
    }),
    query.graph({
      entity: "commission_payout",
      fields: [
        "id",
        "sales_rep_id",
        "currency_code",
        "amount",
        "period",
        "paid_at",
        "reference",
      ],
      filters: { ...ofRep, period },
    }),
  ])

  const entries = new Map(
    [...earned.data, ...voided.data].map((entry) => [entry.id, entry])
  )

  return {
    entries: [...entries.values()] as EntryRow[],
    adjustments: adjustments.data as AdjustmentRow[],
    payouts: payouts.data as PayoutRow[],
  }
}

/** All of one rep's entries, adjustments and payouts, for month-by-month history. */
export const loadRepHistory = async (
  container: MedusaContainer,
  salesRepId: string
): Promise<{
  entries: EntryRow[]
  adjustments: AdjustmentRow[]
  payouts: PayoutRow[]
}> => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const filters = { sales_rep_id: salesRepId }

  const [entries, adjustments, payouts] = await Promise.all([
    query.graph({ entity: "commission_entry", fields: ENTRY_FIELDS, filters }),
    query.graph({
      entity: "commission_adjustment",
      fields: [
        "id",
        "sales_rep_id",
        "currency_code",
        "amount",
        "period",
        "reason",
        "order_id",
        "created_at",
      ],
      filters,
    }),
    query.graph({
      entity: "commission_payout",
      fields: [
        "id",
        "sales_rep_id",
        "currency_code",
        "amount",
        "period",
        "paid_at",
        "reference",
      ],
      filters,
    }),
  ])

  return {
    entries: entries.data as EntryRow[],
    adjustments: adjustments.data as AdjustmentRow[],
    payouts: payouts.data as PayoutRow[],
  }
}
