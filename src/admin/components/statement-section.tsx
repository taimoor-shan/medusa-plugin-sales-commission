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
  STATUS_BADGES,
} from "../lib/format"
import { CurrencySummary, Statement, StatementLine } from "../lib/types"
import { MoneyEntryModal } from "./money-entry-modal"
import { PeriodSelect } from "./period-select"
import { Loading } from "./loading"

const KIND_LABELS: Record<StatementLine["kind"], string> = {
  direct: "Commission",
  level2: "Level 2",
  reversal: "Reversal",
  adjustment: "Adjustment",
  payout: "Payout",
}

const Totals = ({ summary }: { summary: CurrencySummary }) => {
  const money = (amount: number) => formatMoney(amount, summary.currency_code)
  const badge = STATUS_BADGES[summary.status]
  const cells = [
    ["Turnover", money(summary.turnover)],
    ["Direct", money(summary.direct)],
    ["Level 2", money(summary.level2)],
    ["Adjustments", money(summary.adjustments)],
    ["Total", money(summary.total)],
    ["Paid", money(summary.paid)],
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
      <div className="grid grid-cols-3 gap-3 md:grid-cols-6">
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

export const StatementSection = ({ repId }: { repId: string }) => {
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
      queryClient.invalidateQueries({ queryKey: ["sales-rep-statement", repId] })
      queryClient.invalidateQueries({ queryKey: ["commission-report"] })
      toast.success("Payout removed")
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const confirmDelete = async (line: StatementLine) => {
    const confirmed = await prompt({
      title: "Remove payout?",
      description: `Removes the ${formatMoney(line.amount, line.currency_code)} payout recorded by mistake. The month shows as unpaid again if nothing else covers it.`,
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

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-col items-start justify-between gap-2 px-6 py-4 md:flex-row md:items-center">
        <Heading level="h2">Commission statement</Heading>
        <div className="flex flex-wrap items-center gap-2">
          <PeriodSelect value={period} onChange={setPeriod} />
          <Button size="small" variant="secondary" onClick={exportCsv}>
            <ArrowDownTray />
            CSV
          </Button>
          <MoneyEntryModal kind="adjustment" repId={repId} period={period} />
          <MoneyEntryModal kind="payout" repId={repId} period={period} />
        </div>
      </div>

      {isLoading || !data ? (
        <Loading />
      ) : data.lines.length === 0 ? (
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
                <Table.HeaderCell>Note</Table.HeaderCell>
                <Table.HeaderCell />
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {data.lines.map((line) => (
                <Table.Row key={`${line.kind}-${line.source_id}`}>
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
              ))}
            </Table.Body>
          </Table>
        </>
      )}
    </Container>
  )
}
