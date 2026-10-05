import { roundMoney } from "./money"
import { StatementLine } from "./report"

/**
 * What a sales rep may see. Every shape here is built field by field from
 * named values, never by spreading a database row, so a column added to a
 * model can't reach a rep by accident: no addresses, no order contents, no
 * other reps' clients.
 */

export type PortalLine = {
  kind: "commission" | "level2" | "reversal" | "adjustment" | "payout"
  date: string
  currency_code: string
  order_number: number | null
  customer_id: string | null
  client_name: string | null
  referred_rep_name: string | null
  net_value: number | null
  rate: number | null
  amount: number
  note: string | null
}

const REVERSAL_LABELS: Record<string, string> = {
  order_canceled: "Order canceled",
  order_refunded: "Order refunded",
}
const MIXED_REVERSAL_LABEL = "Orders canceled or refunded"

const isLevel2 = (line: StatementLine) =>
  line.kind === "level2" || (line.kind === "reversal" && line.entry_type === "level2")

/**
 * The month's lines as a rep sees them. A direct commission is shown per
 * order. Level 2 comes from other reps' clients, so it is summed per referred
 * rep and shows neither their clients nor their orders.
 */
export const portalStatementLines = (
  lines: StatementLine[],
  repNames: Map<string, string>
): PortalLine[] => {
  const shown: PortalLine[] = []
  const level2Groups = new Map<string, PortalLine & { reasons: Set<string> }>()

  for (const line of lines) {
    if (isLevel2(line)) {
      const key = [line.kind, line.source_sales_rep_id, line.currency_code, line.rate].join("|")
      const group = level2Groups.get(key)
      const reason = line.note ?? ""
      if (group) {
        group.net_value = roundMoney((group.net_value ?? 0) + (line.base_amount ?? 0), line.currency_code)
        group.amount = roundMoney(group.amount + line.amount, line.currency_code)
        group.date = new Date(line.date) > new Date(group.date) ? line.date.toISOString() : group.date
        group.reasons.add(reason)
        continue
      }
      const created = {
        kind: line.kind === "reversal" ? ("reversal" as const) : ("level2" as const),
        date: line.date.toISOString(),
        currency_code: line.currency_code,
        order_number: null,
        customer_id: null,
        client_name: null,
        referred_rep_name: repNames.get(line.source_sales_rep_id ?? "") ?? "Another rep",
        net_value: line.base_amount,
        rate: line.rate,
        amount: line.amount,
        note: null,
        reasons: new Set([reason]),
      }
      level2Groups.set(key, created)
      shown.push(created)
      continue
    }

    shown.push({
      kind:
        line.kind === "direct"
          ? "commission"
          : (line.kind as "reversal" | "adjustment" | "payout"),
      date: line.date.toISOString(),
      currency_code: line.currency_code,
      order_number: line.order_display_id,
      customer_id: line.kind === "direct" || line.kind === "reversal" ? line.customer_id : null,
      client_name: line.kind === "direct" || line.kind === "reversal" ? line.client_name : null,
      referred_rep_name: null,
      net_value: line.base_amount,
      rate: line.rate,
      amount: line.amount,
      note:
        line.kind === "reversal"
          ? (REVERSAL_LABELS[line.note ?? ""] ?? "Order reversed")
          : line.note,
    })
  }

  // Name the reason of a summed Level 2 reversal, then drop the helper field
  return shown.map((line) => {
    const { reasons, ...rest } = line as PortalLine & { reasons?: Set<string> }
    if (reasons && line.kind === "reversal") {
      const labels = new Set([...reasons].map((r) => REVERSAL_LABELS[r] ?? "Order reversed"))
      rest.note = labels.size === 1 ? [...labels][0] : MIXED_REVERSAL_LABEL
    }
    return rest
  })
}

export type PortalClient = {
  customer_id: string
  client_name: string
  current: boolean
  commission_rate: number | null
  since: string | null
  totals: { currency_code: string; turnover: number; commission: number }[]
}

/**
 * The rep's clients for a month: everyone currently assigned, plus former
 * clients whose orders still count in the month, with turnover and commission
 * per currency. Only the rep's own direct commission is counted.
 */
export const portalClients = ({
  assignments,
  lines,
}: {
  assignments: {
    customer_id: string
    client_name: string
    commission_rate: number
    starts_at: Date
  }[]
  lines: StatementLine[]
}): PortalClient[] => {
  const clients = new Map<string, PortalClient>()

  for (const assignment of assignments) {
    clients.set(assignment.customer_id, {
      customer_id: assignment.customer_id,
      client_name: assignment.client_name,
      current: true,
      commission_rate: assignment.commission_rate,
      since: assignment.starts_at.toISOString(),
      totals: [],
    })
  }

  const ownOrderLines = lines.filter(
    (line) =>
      line.customer_id &&
      (line.kind === "direct" || (line.kind === "reversal" && line.entry_type === "direct"))
  )

  for (const line of ownOrderLines) {
    let client = clients.get(line.customer_id!)
    if (!client) {
      client = {
        customer_id: line.customer_id!,
        client_name: line.client_name ?? "Client",
        current: false,
        commission_rate: line.rate,
        since: null,
        totals: [],
      }
      clients.set(client.customer_id, client)
    }

    let total = client.totals.find((t) => t.currency_code === line.currency_code)
    if (!total) {
      total = { currency_code: line.currency_code, turnover: 0, commission: 0 }
      client.totals.push(total)
    }
    total.turnover = roundMoney(total.turnover + (line.base_amount ?? 0), line.currency_code)
    total.commission = roundMoney(total.commission + line.amount, line.currency_code)
  }

  return [...clients.values()]
    .map((client) => ({
      ...client,
      totals: [...client.totals].sort((a, b) => a.currency_code.localeCompare(b.currency_code)),
    }))
    .sort((a, b) => a.client_name.localeCompare(b.client_name))
}
