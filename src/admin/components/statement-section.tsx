import { ArrowDownTray, Trash } from "@medusajs/icons"
import {
  Badge,
  Button,
  Container,
  Heading,
  IconButton,
  Table,
  Text,
  toast,
  usePrompt,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { sdk } from "../lib/client"
import { downloadFile } from "../lib/download"
import {
  currentPeriod,
  errorMessage,
  formatDate,
  formatMoney,
  LINE_BADGES,
  STATUS_BADGES,
} from "../lib/format"
import { CurrencySummary, Statement, StatementLine } from "../lib/types"
import { AdjustmentDrawer } from "./adjustment-drawer"
import { Loading } from "./loading"
import { PayoutDrawer } from "./payout-drawer"
import { PeriodSelect } from "./period-select"

const KIND_LABELS: Record<StatementLine["kind"], string> = {
  direct: "Commission",
  level2: "Level 2",
  reversal: "Reversal",
  adjustment: "Adjustment",
  payout: "Payout",
}

/** The month's figures in one currency, from what was owed at the start to what is owed at the end. */
const Totals = ({ summary }: { summary: CurrencySummary }) => {
  const money = (amount: number) => formatMoney(amount, summary.currency_code)
  const badge = STATUS_BADGES[summary.status]
  const cells: [string, string][] = [
    ["Owed at start", money(summary.opening)],
    ["Turnover", money(summary.turnover)],
    ["Direct", money(summary.direct)],
    ["Level 2", money(summary.level2)],
    ["Adjustments", money(summary.adjustments)],
    ["Earned", money(summary.total)],
    ["Paid", money(summary.paid)],
    ["Owed at end", money(summary.closing)],
  ]

  return (
    <div className="flex flex-col gap-y-3 px-6 py-4">
      <div className="flex items-center gap-x-2">
        <Text size="small" leading="compact" weight="plus">
          {summary.currency_code.toUpperCase()}
        </Text>
        <Badge size="2xsmall" color={badge.color}>
          {badge.label}
        </Badge>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {cells.map(([label, value]) => (
          <div key={label} className="flex flex-col gap-y-1">
            <Text size="xsmall" leading="compact" className="text-ui-fg-subtle">
              {label}
            </Text>
            <Text size="small" leading="compact" weight="plus">
              {value}
            </Text>
          </div>
        ))}
      </div>
    </div>
  )
}

export const StatementSection = ({
  repId,
  payoutCurrency,
}: {
  repId: string
  payoutCurrency: string | null
}) => {
  const [period, setPeriod] = useState(currentPeriod())
  const queryClient = useQueryClient()
  const prompt = usePrompt()

  const { data, isLoading } = useQuery({
    queryKey: ["sales-rep-statement", repId, period],
    queryFn: () =>
      sdk.client.fetch<Statement>(`/admin/sales-reps/${repId}/statement`, {
        query: { period },
      }),
  })

  const deletePayout = useMutation({
    mutationFn: (payoutId: string) =>
      sdk.client.fetch(`/admin/sales-commission/payouts/${payoutId}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      for (const key of [
        "sales-rep-statement",
        "sales-rep-balance",
        "commission-report",
        "payment-run",
      ]) {
        queryClient.invalidateQueries({ queryKey: [key] })
      }
      toast.success("Payout removed")
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const confirmDelete = async (line: StatementLine) => {
    const confirmed = await prompt({
      title: "Remove payout?",
      description: `Removes the ${formatMoney(line.amount, line.currency_code)} payout recorded by mistake. What it paid becomes payable again, and a bonus recorded with it is removed too.`,
      confirmText: "Remove",
      cancelText: "Cancel",
    })
    if (confirmed) {
      deletePayout.mutate(line.source_id)
    }
  }

  const exportCsv = () =>
    downloadFile(
      `/admin/sales-reps/${repId}/statement?period=${period}&format=csv`,
      "text/csv",
      `commission-statement-${period}.csv`
    ).catch((error) => toast.error(errorMessage(error)))

  const carried = (data?.totals ?? []).filter((summary) => summary.opening !== 0)

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-col items-start justify-between gap-2 px-6 py-4 md:flex-row md:items-center">
        <div className="flex items-center gap-x-2">
          <Heading level="h2">Commission statement</Heading>
          {data && (
            <Badge size="2xsmall" color={data.approved ? "green" : "orange"}>
              {data.approved ? "Approved" : "Open"}
            </Badge>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PeriodSelect value={period} onChange={setPeriod} />
          <Button size="small" variant="secondary" onClick={exportCsv}>
            <ArrowDownTray />
            CSV
          </Button>
          <AdjustmentDrawer repId={repId} payoutCurrency={payoutCurrency} />
          <PayoutDrawer repId={repId} payoutCurrency={payoutCurrency} />
        </div>
      </div>

      {isLoading || !data ? (
        <Loading />
      ) : data.lines.length === 0 && carried.length === 0 ? (
        <div className="px-6 py-4">
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Nothing recorded for this month.
          </Text>
        </div>
      ) : (
        <>
          {data.totals.map((summary) => (
            <Totals key={summary.currency_code} summary={summary} />
          ))}
          <div className="overflow-x-auto">
            <Table>
              <Table.Header>
                <Table.Row>
                  <Table.HeaderCell>Date</Table.HeaderCell>
                  <Table.HeaderCell>Type</Table.HeaderCell>
                  <Table.HeaderCell>Order</Table.HeaderCell>
                  <Table.HeaderCell>Client</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Net value</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Rate</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Amount</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Balance</Table.HeaderCell>
                  <Table.HeaderCell>Status</Table.HeaderCell>
                  <Table.HeaderCell>Note</Table.HeaderCell>
                  <Table.HeaderCell />
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {carried.map((summary) => (
                  <Table.Row key={`carried-${summary.currency_code}`}>
                    <Table.Cell />
                    <Table.Cell>Brought forward</Table.Cell>
                    <Table.Cell>-</Table.Cell>
                    <Table.Cell>Left over from earlier months</Table.Cell>
                    <Table.Cell className="text-right">-</Table.Cell>
                    <Table.Cell className="text-right">-</Table.Cell>
                    <Table.Cell className="text-right">-</Table.Cell>
                    <Table.Cell className="text-right">
                      {formatMoney(summary.opening, summary.currency_code)}
                    </Table.Cell>
                    <Table.Cell />
                    <Table.Cell />
                    <Table.Cell />
                  </Table.Row>
                ))}
                {data.lines.map((line) => {
                  const badge = LINE_BADGES[line.status]

                  return (
                    <Table.Row key={`${line.kind}-${line.source_id}-${line.date}`}>
                      <Table.Cell>{formatDate(line.date)}</Table.Cell>
                      <Table.Cell>{KIND_LABELS[line.kind]}</Table.Cell>
                      <Table.Cell>
                        {line.order_display_id ? `#${line.order_display_id}` : "-"}
                      </Table.Cell>
                      <Table.Cell>{line.client_name ?? "-"}</Table.Cell>
                      <Table.Cell className="text-right">
                        {line.base_amount === null
                          ? "-"
                          : formatMoney(line.base_amount, line.currency_code)}
                      </Table.Cell>
                      <Table.Cell className="text-right">
                        {line.rate === null ? "-" : `${line.rate}%`}
                      </Table.Cell>
                      <Table.Cell className="text-right">
                        {formatMoney(line.amount, line.currency_code)}
                        {line.fx_rate && line.order_currency_code && line.order_amount !== null && (
                          <Text size="xsmall" leading="compact" className="text-ui-fg-muted">
                            {formatMoney(line.order_amount, line.order_currency_code)} ×{" "}
                            {line.fx_rate}
                          </Text>
                        )}
                      </Table.Cell>
                      <Table.Cell className="text-right">
                        {formatMoney(line.balance, line.currency_code)}
                      </Table.Cell>
                      <Table.Cell>
                        <Badge size="2xsmall" color={badge.color}>
                          {badge.label}
                        </Badge>
                      </Table.Cell>
                      <Table.Cell>{line.note ?? ""}</Table.Cell>
                      <Table.Cell>
                        {line.kind === "payout" && (
                          <IconButton
                            size="small"
                            variant="transparent"
                            disabled={deletePayout.isPending}
                            onClick={() => confirmDelete(line)}
                          >
                            <Trash />
                          </IconButton>
                        )}
                      </Table.Cell>
                    </Table.Row>
                  )
                })}
              </Table.Body>
            </Table>
          </div>
        </>
      )}
    </Container>
  )
}
