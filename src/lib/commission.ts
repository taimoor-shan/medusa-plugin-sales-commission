import { BigNumberInput } from "@medusajs/framework/types"
import { MathBN } from "@medusajs/framework/utils"
import { percentOf, roundMoney } from "./money"
import { toPeriod } from "./period"

export type OrderSnapshot = {
  id: string
  display_id: number
  created_at: Date | string
  currency_code: string
  customer_id: string
  client_name: string
  item_total: BigNumberInput
  item_tax_total: BigNumberInput
}

type Interval = {
  starts_at: Date | string
  ends_at: Date | string | null
  /** The interval also stops here without anyone ending it (Level 2 terms) */
  expires_at?: Date | string | null
}

export type AssignmentRow = Interval & {
  id: string
  sales_rep_id: string
  customer_id: string
  commission_rate: BigNumberInput
}

export type ReferralRow = Interval & {
  id: string
  referrer_sales_rep_id: string
  referred_sales_rep_id: string
  level2_rate: BigNumberInput
}

export type CommissionEntryDraft = {
  sales_rep_id: string
  type: "direct" | "level2"
  order_id: string
  order_display_id: number
  order_created_at: Date
  customer_id: string
  client_name: string
  source_sales_rep_id: string | null
  client_assignment_id: string
  rep_referral_id: string | null
  currency_code: string
  base_amount: number
  rate: number
  amount: number
  /** Set when the entry is converted to the rep's payout currency */
  settlement_currency_code?: string
  settlement_amount?: number
  fx_rate?: number | null
  fx_rate_date?: string | null
  fx_source?: string | null
  payment_id: string | null
  earned_at: Date
  period: string
}

/** Items' total excluding VAT, after discounts. Shipping is not part of it. */
export const netProductValue = (
  order: Pick<OrderSnapshot, "item_total" | "item_tax_total" | "currency_code">
): number =>
  roundMoney(
    MathBN.sub(order.item_total, order.item_tax_total),
    order.currency_code
  )

/**
 * The row whose half-open interval [starts_at, end) contains `at`, where the
 * end is whichever of `ends_at` and `expires_at` comes first.
 */
export const findEffective = <T extends Interval>(
  rows: T[],
  at: Date | string
): T | undefined => {
  const time = new Date(at).getTime()
  const stops = (value: Date | string | null | undefined) =>
    value !== null && value !== undefined && time >= new Date(value).getTime()

  return rows.find(
    (row) =>
      new Date(row.starts_at).getTime() <= time &&
      !stops(row.ends_at) &&
      !stops(row.expires_at)
  )
}

/**
 * The commission entries one paid order earns. The assignment and referral in
 * effect when the order was placed decide who is credited and at which rate;
 * the payment time decides the month.
 */
export const computeCommissionEntries = ({
  order,
  assignments,
  referrals,
  earnedAt,
  timezone,
  paymentId = null,
}: {
  order: OrderSnapshot
  assignments: AssignmentRow[]
  referrals: ReferralRow[]
  earnedAt: Date
  timezone: string
  paymentId?: string | null
}): CommissionEntryDraft[] => {
  const assignment = findEffective(
    assignments.filter((row) => row.customer_id === order.customer_id),
    order.created_at
  )
  if (!assignment) {
    return []
  }

  const base = netProductValue(order)
  if (base <= 0) {
    return []
  }

  const shared = {
    order_id: order.id,
    order_display_id: order.display_id,
    order_created_at: new Date(order.created_at),
    customer_id: order.customer_id,
    client_name: order.client_name,
    client_assignment_id: assignment.id,
    currency_code: order.currency_code,
    base_amount: base,
    payment_id: paymentId,
    earned_at: earnedAt,
    period: toPeriod(earnedAt, timezone),
  }

  const directRate = MathBN.convert(assignment.commission_rate).toNumber()
  const entries: CommissionEntryDraft[] = [
    {
      ...shared,
      sales_rep_id: assignment.sales_rep_id,
      type: "direct",
      source_sales_rep_id: null,
      rep_referral_id: null,
      rate: directRate,
      amount: percentOf(base, directRate, order.currency_code),
    },
  ]

  const referral = findEffective(
    referrals.filter(
      (row) => row.referred_sales_rep_id === assignment.sales_rep_id
    ),
    order.created_at
  )
  if (referral) {
    const level2Rate = MathBN.convert(referral.level2_rate).toNumber()
    entries.push({
      ...shared,
      sales_rep_id: referral.referrer_sales_rep_id,
      type: "level2",
      source_sales_rep_id: assignment.sales_rep_id,
      rep_referral_id: referral.id,
      rate: level2Rate,
      amount: percentOf(base, level2Rate, order.currency_code),
    })
  }

  return entries
}
