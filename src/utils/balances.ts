import { MedusaContainer } from "@medusajs/framework/types"
import { currencyBalances, CurrencyBalance, paidInYear } from "../lib/balance"
import { allLines, StatementLine } from "../lib/report"
import {
  History,
  loadAllHistory,
  loadApprovedThrough,
  loadRepHistory,
} from "./period-activity"

export type RepBalances = {
  approved_through: string | null
  lines: StatementLine[]
  balances: CurrencyBalance[]
  paid_this_year: Record<string, number>
}

/** A rep's lines across every month, and what they are owed per currency. */
export const loadRepBalances = async (
  container: MedusaContainer,
  salesRepId: string,
  { year }: { year: string }
): Promise<RepBalances> => {
  const [history, approvedThrough] = await Promise.all([
    loadRepHistory(container, salesRepId),
    loadApprovedThrough(container),
  ])
  const lines = allLines(history)

  return {
    approved_through: approvedThrough,
    lines,
    balances: currencyBalances({ lines, approvedThrough }),
    paid_this_year: paidInYear(lines, year),
  }
}

/** Every rep's lines at once, for the payment run and the rep list. */
export const loadEveryLine = async (
  container: MedusaContainer
): Promise<{ approved_through: string | null; lines: StatementLine[] }> => {
  const [history, approvedThrough] = await Promise.all([
    loadAllHistory(container),
    loadApprovedThrough(container),
  ])

  return { approved_through: approvedThrough, lines: allLines(history) }
}

/** What each rep is owed per currency; reps with no activity are left out. */
export const balancesByRep = (
  lines: StatementLine[],
  approvedThrough: string | null
): Record<string, CurrencyBalance[]> => {
  const byRep = new Map<string, StatementLine[]>()
  for (const line of lines) {
    byRep.set(line.sales_rep_id, [...(byRep.get(line.sales_rep_id) ?? []), line])
  }

  return Object.fromEntries(
    [...byRep.entries()].map(([repId, repLines]) => [
      repId,
      currencyBalances({ lines: repLines, approvedThrough }),
    ])
  )
}

export const historyBalances = (history: History, approvedThrough: string | null) =>
  currencyBalances({ lines: allLines(history), approvedThrough })

/** What one rep can be paid now in one currency, from lines already loaded. */
export const payableFor = ({
  lines,
  salesRepId,
  currencyCode,
  approvedThrough,
}: {
  lines: StatementLine[]
  salesRepId: string
  currencyCode: string
  approvedThrough: string | null
}): number =>
  currencyBalances({
    lines: lines.filter(
      (line) =>
        line.sales_rep_id === salesRepId && line.currency_code === currencyCode
    ),
    approvedThrough,
  })[0]?.payable ?? 0
