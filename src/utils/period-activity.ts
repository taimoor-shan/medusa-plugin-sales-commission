import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { latestApproved } from "../lib/approval"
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
  "settlement_currency_code",
  "settlement_amount",
  "fx_rate",
  "earned_at",
  "period",
  "voided_at",
  "void_period",
  "void_reason",
]

const ADJUSTMENT_FIELDS = [
  "id",
  "sales_rep_id",
  "currency_code",
  "amount",
  "period",
  "reason",
  "order_id",
  "created_at",
  "created_by",
]

const PAYOUT_FIELDS = [
  "id",
  "sales_rep_id",
  "currency_code",
  "amount",
  "period",
  "paid_at",
  "reference",
]

export type History = {
  entries: EntryRow[]
  adjustments: AdjustmentRow[]
  payouts: PayoutRow[]
}

/**
 * Everything that moves a month's balance: entries earned or voided in the
 * month, and the month's adjustments and payouts. Optionally for one rep.
 */
export const loadPeriodActivity = async (
  container: MedusaContainer,
  { period, salesRepId }: { period: string; salesRepId?: string }
): Promise<History> => {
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
      fields: ADJUSTMENT_FIELDS,
      filters: { ...ofRep, period },
    }),
    query.graph({
      entity: "commission_payout",
      fields: PAYOUT_FIELDS,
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
): Promise<History> => loadHistory(container, { sales_rep_id: salesRepId })

/** Every rep's entries, adjustments and payouts. */
export const loadAllHistory = async (
  container: MedusaContainer
): Promise<History> => loadHistory(container, {})

const loadHistory = async (
  container: MedusaContainer,
  filters: Record<string, unknown>
): Promise<History> => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const [entries, adjustments, payouts] = await Promise.all([
    query.graph({ entity: "commission_entry", fields: ENTRY_FIELDS, filters }),
    query.graph({
      entity: "commission_adjustment",
      fields: ADJUSTMENT_FIELDS,
      filters,
    }),
    query.graph({ entity: "commission_payout", fields: PAYOUT_FIELDS, filters }),
  ])

  return {
    entries: entries.data as EntryRow[],
    adjustments: adjustments.data as AdjustmentRow[],
    payouts: payouts.data as PayoutRow[],
  }
}

/** The months the owner has approved, oldest first. */
export const loadApprovedPeriods = async (
  container: MedusaContainer
): Promise<string[]> => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "period_approval",
    fields: ["period"],
  })

  return data.map((row) => row.period as string).sort()
}

/** The latest approved month, or null. Everything up to it is payable. */
export const loadApprovedThrough = async (
  container: MedusaContainer
): Promise<string | null> => latestApproved(await loadApprovedPeriods(container))
