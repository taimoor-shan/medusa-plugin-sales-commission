import {
  AssignmentRow,
  computeCommissionEntries,
  OrderSnapshot,
  ReferralRow,
} from "./commission"
import { convertAmount, crossRate } from "./fx"

/** What an order that is not paid yet would earn if it were paid now. */
export type PendingLine = {
  sales_rep_id: string
  type: "direct" | "level2"
  order_id: string
  order_display_id: number
  order_created_at: Date
  customer_id: string
  client_name: string
  source_sales_rep_id: string | null
  /** The order's currency; `base_amount` and `amount` are in it */
  currency_code: string
  base_amount: number
  rate: number
  amount: number
  /** The rep's payout currency, at the latest stored rate. The rate is an estimate until the order is paid */
  settlement_currency_code: string
  settlement_amount: number
  settlement_base_amount: number
  fx_rate: number | null
}

/**
 * The commission each unpaid order is expected to earn, worked out the same
 * way as when it is paid: the assignment and referral in effect when the order
 * was placed decide who earns and at which rate. Orders nobody is assigned to
 * earn nothing.
 *
 * Reps paid in another currency than the order's get the expected amount at
 * `eurRate` (forint per euro), the latest rate known; without one the order's
 * own currency is shown.
 */
export const pendingLines = ({
  orders,
  assignments,
  referrals,
  payoutCurrencies,
  eurRate,
  now,
  timezone,
}: {
  orders: OrderSnapshot[]
  assignments: AssignmentRow[]
  referrals: ReferralRow[]
  /** Lowercase payout currency per rep, or null/missing for none */
  payoutCurrencies: Map<string, string | null>
  eurRate: number | null
  now: Date
  timezone: string
}): PendingLine[] =>
  orders
    .flatMap((order) =>
      computeCommissionEntries({
        order,
        assignments,
        referrals,
        earnedAt: now,
        timezone,
      })
    )
    .map((draft) => {
      const payout = payoutCurrencies.get(draft.sales_rep_id) ?? draft.currency_code
      const convert = payout !== draft.currency_code && eurRate !== null
      const rate = convert
        ? crossRate({ from: draft.currency_code, to: payout, eurRate })
        : null

      return {
        sales_rep_id: draft.sales_rep_id,
        type: draft.type,
        order_id: draft.order_id,
        order_display_id: draft.order_display_id,
        order_created_at: draft.order_created_at,
        customer_id: draft.customer_id,
        client_name: draft.client_name,
        source_sales_rep_id: draft.source_sales_rep_id,
        currency_code: draft.currency_code,
        base_amount: draft.base_amount,
        rate: draft.rate,
        amount: draft.amount,
        settlement_currency_code: rate ? payout : draft.currency_code,
        settlement_amount: rate
          ? convertAmount({ amount: draft.amount, rate, to: payout })
          : draft.amount,
        settlement_base_amount: rate
          ? convertAmount({ amount: draft.base_amount, rate, to: payout })
          : draft.base_amount,
        fx_rate: rate,
      }
    })

/** The expected amounts per currency: what the rep's unpaid orders add up to. */
export const pendingTotals = (
  lines: PendingLine[]
): { currency_code: string; amount: number; orders: number }[] => {
  const totals = new Map<string, { amount: number; orders: Set<string> }>()
  for (const line of lines) {
    const total = totals.get(line.settlement_currency_code) ?? {
      amount: 0,
      orders: new Set<string>(),
    }
    total.amount += line.settlement_amount
    total.orders.add(line.order_id)
    totals.set(line.settlement_currency_code, total)
  }

  return [...totals.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency_code, { amount, orders }]) => ({
      currency_code,
      amount: Math.round(amount * 100) / 100,
      orders: orders.size,
    }))
}
