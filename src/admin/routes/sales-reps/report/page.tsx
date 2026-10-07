import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowDownTray } from "@medusajs/icons"
import {
  Badge,
  Button,
  Container,
  Heading,
  Table,
  Text,
  toast,
} from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import { PeriodSelect } from "../../../components/period-select"
import { sdk } from "../../../lib/client"
import { downloadFile } from "../../../lib/download"
import {
  currentPeriod,
  errorMessage,
  formatMoney,
  monthLabel,
  STATUS_BADGES,
} from "../../../lib/format"
import { ReportRow } from "../../../lib/types"
import { Loading } from "../../../components/loading"

const CommissionReportPage = () => {
  const [period, setPeriod] = useState(currentPeriod())

  const { data, isLoading } = useQuery({
    queryKey: ["commission-report", period],
    queryFn: () =>
      sdk.client.fetch<{
        period: string
        approved: boolean
        approved_through: string | null
        rows: ReportRow[]
      }>(
        "/admin/sales-commission/report",
        { query: { period } }
      ),
  })

  const exportCsv = () =>
    downloadFile(
      `/admin/sales-commission/report?period=${period}&format=csv`,
      "text/csv",
      `commission-report-${period}.csv`
    ).catch((error) => toast.error(errorMessage(error)))

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-col items-start justify-between gap-2 px-6 py-4 md:flex-row md:items-center">
        <div className="flex flex-col gap-y-1">
          <div className="flex items-center gap-x-2">
            <Heading>Commission report</Heading>
            {data && (
              <Badge size="2xsmall" color={data.approved ? "green" : "orange"}>
                {data.approved ? "Approved" : "Open"}
              </Badge>
            )}
          </div>
          <Text size="small" className="text-ui-fg-subtle">
            What each rep was owed at the start of {monthLabel(period)}, what the
            month earned and paid, and what is owed at the end. Commission
            counts in the month the order was paid. Totals are per currency.
          </Text>
        </div>
        <div className="flex items-center gap-x-2">
          <PeriodSelect value={period} onChange={setPeriod} />
          <Button size="small" variant="secondary" asChild>
            <Link to="/sales-reps/payment-run">Payment run</Link>
          </Button>
          <Button size="small" variant="secondary" onClick={exportCsv}>
            <ArrowDownTray />
            Export CSV
          </Button>
        </div>
      </div>
      {isLoading || !data ? (
        <Loading />
      ) : data.rows.length === 0 ? (
        <div className="px-6 py-4">
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            No commission recorded for this month.
          </Text>
        </div>
      ) : (
        <div className="overflow-x-auto">
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Sales rep</Table.HeaderCell>
              <Table.HeaderCell>Currency</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Owed at start</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Direct</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Level 2</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Adjustments</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Earned</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Paid</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Owed at end</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {data.rows.map((row) => {
              const money = (amount: number) =>
                formatMoney(amount, row.currency_code)
              const badge = STATUS_BADGES[row.status]

              return (
                <Table.Row key={`${row.sales_rep_id}-${row.currency_code}`}>
                  <Table.Cell>
                    <Link
                      to={`/sales-reps/${row.sales_rep_id}`}
                      className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
                    >
                      {row.sales_rep_name}
                    </Link>
                  </Table.Cell>
                  <Table.Cell>{row.currency_code.toUpperCase()}</Table.Cell>
                  <Table.Cell className="text-right">{money(row.opening)}</Table.Cell>
                  <Table.Cell className="text-right">{money(row.direct)}</Table.Cell>
                  <Table.Cell className="text-right">{money(row.level2)}</Table.Cell>
                  <Table.Cell className="text-right">{money(row.adjustments)}</Table.Cell>
                  <Table.Cell className="text-right">{money(row.total)}</Table.Cell>
                  <Table.Cell className="text-right">{money(row.paid)}</Table.Cell>
                  <Table.Cell className="text-right">{money(row.closing)}</Table.Cell>
                  <Table.Cell>
                    <Badge size="2xsmall" color={badge.color}>
                      {badge.label}
                    </Badge>
                  </Table.Cell>
                </Table.Row>
              )
            })}
          </Table.Body>
        </Table>
        </div>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Commission report",
})

export default CommissionReportPage
