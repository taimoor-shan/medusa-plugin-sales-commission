import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowDownTray } from "@medusajs/icons"
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  Container,
  Drawer,
  Heading,
  Input,
  Label,
  Table,
  Text,
  toast,
  usePrompt,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { FxRatesSection } from "../../../components/fx-rates-section"
import { Loading } from "../../../components/loading"
import { sdk } from "../../../lib/client"
import {
  currencyStep,
  errorMessage,
  formatMoney,
  monthLabel,
  today,
} from "../../../lib/format"
import { PaymentRun, PaymentRunRow } from "../../../lib/types"

const rowKey = (row: PaymentRunRow) => `${row.sales_rep_id}:${row.currency_code}`

const csvCell = (value: string | number) => {
  const text = String(value)
  // A cell starting with = + - @ would run as a formula in a spreadsheet
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

const downloadCsv = (fileName: string, rows: (string | number)[][]) => {
  const csv = "﻿" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n")
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }))
  const link = document.createElement("a")
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}

/** What a row says about itself, beside the amount. */
const rowNote = (row: PaymentRunRow, minimums: Record<string, number>) => {
  const money = (amount: number) => formatMoney(amount, row.currency_code)
  const notes: string[] = []

  if (row.to_recover > 0) {
    notes.push(
      `Paid ahead ${money(row.to_recover)}. Netted from what they earn next`
    )
  }
  if (row.below_minimum) {
    notes.push(
      `Below the minimum of ${money(minimums[row.currency_code] ?? 0)}. Rolls over to the next run`
    )
  }
  if (row.brought_forward > 0) {
    notes.push(`Includes ${money(row.brought_forward)} from earlier months`)
  }
  if (row.open_earned > 0) {
    notes.push(`${money(row.open_earned)} more waits for its month to be approved`)
  }

  return notes
}

const PaymentRunPage = () => {
  const queryClient = useQueryClient()
  const prompt = usePrompt()
  const [selected, setSelected] = useState<Record<string, boolean>>({})
  const [amounts, setAmounts] = useState<Record<string, string>>({})
  const [open, setOpen] = useState(false)
  const [paidAt, setPaidAt] = useState(today())
  const [reference, setReference] = useState("")

  const { data, isLoading } = useQuery({
    queryKey: ["payment-run"],
    queryFn: () => sdk.client.fetch<PaymentRun>("/admin/sales-commission/payment-run"),
  })

  // A fresh list starts with everything payable ticked and filled in
  const signature = JSON.stringify(data?.rows ?? [])
  useEffect(() => {
    if (!data) return
    setSelected(
      Object.fromEntries(
        data.rows.map((row) => [rowKey(row), row.payable > 0 && !row.below_minimum])
      )
    )
    setAmounts(
      Object.fromEntries(
        data.rows.map((row) => [rowKey(row), row.payable > 0 ? String(row.payable) : ""])
      )
    )
  }, [signature]) // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = () => {
    for (const key of [
      "payment-run",
      "periods",
      "sales-rep-balance",
      "sales-rep-statement",
      "commission-report",
      "rep-balances",
    ]) {
      queryClient.invalidateQueries({ queryKey: [key] })
    }
  }

  const approve = useMutation({
    mutationFn: (through: string) =>
      sdk.client.fetch("/admin/sales-commission/periods", {
        method: "POST",
        body: { through },
      }),
    onSuccess: () => {
      refresh()
      toast.success("Months approved")
    },
    onError: (e) => toast.error(errorMessage(e)),
  })

  const reopen = useMutation({
    mutationFn: () =>
      sdk.client.fetch("/admin/sales-commission/periods/latest", { method: "DELETE" }),
    onSuccess: () => {
      refresh()
      toast.success("Approval undone")
    },
    onError: (e) => toast.error(errorMessage(e)),
  })

  const items = useMemo(
    () =>
      (data?.rows ?? [])
        .filter((row) => selected[rowKey(row)] && Number(amounts[rowKey(row)]) > 0)
        .map((row) => ({
          sales_rep_id: row.sales_rep_id,
          currency_code: row.currency_code,
          amount: Number(amounts[rowKey(row)]),
        })),
    [data, selected, amounts]
  )

  const totals = useMemo(() => {
    const byCurrency = new Map<string, number>()
    for (const item of items) {
      byCurrency.set(item.currency_code, (byCurrency.get(item.currency_code) ?? 0) + item.amount)
    }
    return [...byCurrency.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [items])

  const record = useMutation({
    mutationFn: () =>
      sdk.client.fetch("/admin/sales-commission/payment-run", {
        method: "POST",
        body: { items, paid_at: paidAt, reference: reference.trim() || null },
      }),
    onSuccess: () => {
      refresh()
      toast.success("Payouts recorded")
      setOpen(false)
    },
    onError: (e) => toast.error(errorMessage(e)),
  })

  const confirmApprove = async (through: string, count: number) => {
    const confirmed = await prompt({
      title: `Approve through ${monthLabel(through)}?`,
      description: `What reps earned in ${count === 1 ? "this month" : `these ${count} months`} becomes payable. Statements of an approved month don't change; later refunds and adjustments land in the month they happen. You can undo the latest approval until you record a payout.`,
      confirmText: "Approve",
      cancelText: "Cancel",
    })
    if (confirmed) approve.mutate(through)
  }

  const confirmReopen = async (period: string) => {
    const confirmed = await prompt({
      title: `Undo the approval of ${monthLabel(period)}?`,
      description: "What was earned in it stops being payable until you approve it again.",
      confirmText: "Undo approval",
      cancelText: "Cancel",
    })
    if (confirmed) reopen.mutate()
  }

  const exportCsv = () =>
    downloadCsv(`payment-run-${today()}.csv`, [
      ["Rep", "Email", "Currency", "Amount"],
      ...(data?.rows ?? [])
        .filter((row) => selected[rowKey(row)] && Number(amounts[rowKey(row)]) > 0)
        .map((row) => [
          row.sales_rep_name,
          row.sales_rep_email,
          row.currency_code.toUpperCase(),
          Number(amounts[rowKey(row)]),
        ]),
    ])

  const lastClosed = data?.closed_unapproved[data.closed_unapproved.length - 1]

  return (
    <div className="flex flex-col gap-y-3">
      <Container className="divide-y p-0">
        <div className="flex flex-col items-start justify-between gap-2 px-6 py-4 md:flex-row md:items-center">
          <div className="flex flex-col gap-y-1">
            <Heading>Payment run</Heading>
            <Text size="small" className="text-ui-fg-subtle">
              Pay what reps are owed. Only months you have approved are payable;
              the amounts are filled in from each rep's balance.
            </Text>
          </div>
          <Button size="small" variant="secondary" asChild>
            <Link to="/sales-reps/report">Monthly report</Link>
          </Button>
        </div>

        {isLoading || !data ? (
          <Loading />
        ) : (
          <div className="flex flex-col gap-y-3 px-6 py-4">
            {data.closed_unapproved.length > 0 && lastClosed ? (
              <Alert variant="warning">
                {data.closed_unapproved.length === 1
                  ? `${monthLabel(lastClosed)} is over and not approved yet.`
                  : `${data.closed_unapproved.map(monthLabel).join(", ")} are over and not approved yet.`}{" "}
                Check the monthly report, then approve it to make what reps
                earned payable.
              </Alert>
            ) : (
              <Text size="small" leading="compact" className="text-ui-fg-subtle">
                {data.approved_through
                  ? `All finished months are approved, through ${monthLabel(data.approved_through)}.`
                  : "Nothing to approve yet."}
              </Text>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {lastClosed && (
                <Button
                  size="small"
                  isLoading={approve.isPending}
                  onClick={() => confirmApprove(lastClosed, data.closed_unapproved.length)}
                >
                  Approve through {monthLabel(lastClosed)}
                </Button>
              )}
              {data.approved_through && (
                <Button
                  size="small"
                  variant="secondary"
                  isLoading={reopen.isPending}
                  onClick={() => confirmReopen(data.approved_through!)}
                >
                  Undo approval of {monthLabel(data.approved_through)}
                </Button>
              )}
            </div>
          </div>
        )}
      </Container>

      <Container className="divide-y p-0">
        <div className="flex items-center justify-between px-6 py-4">
          <Heading level="h2">Payable now</Heading>
          {data?.payout_day && (
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              Usual payout day: the {data.payout_day}th
            </Text>
          )}
        </div>

        {isLoading || !data ? (
          <Loading />
        ) : data.rows.length === 0 ? (
          <div className="px-6 py-4">
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              Nobody is owed anything right now.
            </Text>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table>
                <Table.Header>
                  <Table.Row>
                    <Table.HeaderCell />
                    <Table.HeaderCell>Rep</Table.HeaderCell>
                    <Table.HeaderCell>Currency</Table.HeaderCell>
                    <Table.HeaderCell className="text-right">Payable</Table.HeaderCell>
                    <Table.HeaderCell className="text-right">Pay</Table.HeaderCell>
                    <Table.HeaderCell>Note</Table.HeaderCell>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {data.rows.map((row) => {
                    const key = rowKey(row)
                    const payable = row.payable > 0
                    const notes = rowNote(row, data.minimums)

                    return (
                      <Table.Row key={key}>
                        <Table.Cell>
                          {payable && (
                            <Checkbox
                              checked={selected[key] ?? false}
                              onCheckedChange={(checked) =>
                                setSelected({ ...selected, [key]: checked === true })
                              }
                            />
                          )}
                        </Table.Cell>
                        <Table.Cell>
                          <Link
                            to={`/sales-reps/${row.sales_rep_id}`}
                            className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
                          >
                            {row.sales_rep_name}
                          </Link>
                        </Table.Cell>
                        <Table.Cell>{row.currency_code.toUpperCase()}</Table.Cell>
                        <Table.Cell className="text-right">
                          {formatMoney(row.payable, row.currency_code)}
                        </Table.Cell>
                        <Table.Cell className="text-right">
                          {payable ? (
                            <div className="ml-auto w-32">
                              <Input
                                size="small"
                                type="number"
                                min={0}
                                step={currencyStep(row.currency_code)}
                                aria-label={`Amount to pay ${row.sales_rep_name} in ${row.currency_code.toUpperCase()}`}
                                value={amounts[key] ?? ""}
                                onChange={(e) =>
                                  setAmounts({ ...amounts, [key]: e.target.value })
                                }
                              />
                            </div>
                          ) : (
                            "-"
                          )}
                        </Table.Cell>
                        <Table.Cell>
                          {notes.map((note) => (
                            <Text
                              key={note}
                              size="small"
                              leading="compact"
                              className="text-ui-fg-subtle"
                            >
                              {note}
                            </Text>
                          ))}
                        </Table.Cell>
                      </Table.Row>
                    )
                  })}
                </Table.Body>
              </Table>
            </div>
            <div className="flex flex-col items-start justify-between gap-3 px-6 py-4 md:flex-row md:items-center">
              <div className="flex flex-wrap items-center gap-2">
                <Text size="small" leading="compact" className="text-ui-fg-subtle">
                  Selected
                </Text>
                {totals.length === 0 ? (
                  <Text size="small" leading="compact">
                    nothing
                  </Text>
                ) : (
                  totals.map(([currency, total]) => (
                    <Badge key={currency} size="2xsmall" color="blue">
                      {formatMoney(total, currency)}
                    </Badge>
                  ))
                )}
                <Text size="small" leading="compact" className="text-ui-fg-subtle">
                  in {items.length} {items.length === 1 ? "transfer" : "transfers"}
                </Text>
              </div>
              <div className="flex items-center gap-x-2">
                <Button
                  size="small"
                  variant="secondary"
                  disabled={items.length === 0}
                  onClick={exportCsv}
                >
                  <ArrowDownTray />
                  Export CSV
                </Button>
                <Button
                  size="small"
                  disabled={items.length === 0}
                  onClick={() => {
                    setPaidAt(today())
                    setReference(
                      data.approved_through ? `${data.approved_through} run` : ""
                    )
                    setOpen(true)
                  }}
                >
                  Mark selected as paid
                </Button>
              </div>
            </div>
          </>
        )}
      </Container>

      <FxRatesSection />

      <Drawer open={open} onOpenChange={setOpen}>
        <Drawer.Content>
          <Drawer.Header>
            <Drawer.Title>Mark as paid</Drawer.Title>
          </Drawer.Header>
          <Drawer.Body className="flex flex-col gap-y-4 overflow-auto p-4">
            <Text size="small" className="text-ui-fg-subtle">
              Records {items.length} {items.length === 1 ? "payout" : "payouts"} together,
              one per rep and currency. Do this after you have made the
              transfers. A payout that differs from what is payable leaves the
              rest due, or becomes an advance.
            </Text>
            <div className="flex flex-col gap-y-2">
              <Label htmlFor="run-date">Paid on</Label>
              <Input
                id="run-date"
                type="date"
                value={paidAt}
                onChange={(e) => setPaidAt(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-y-2">
              <Label htmlFor="run-reference">Reference (optional)</Label>
              <Input
                id="run-reference"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </div>
          </Drawer.Body>
          <Drawer.Footer>
            <Drawer.Close asChild>
              <Button size="small" variant="secondary" disabled={record.isPending}>
                Cancel
              </Button>
            </Drawer.Close>
            <Button size="small" isLoading={record.isPending} onClick={() => record.mutate()}>
              Record payouts
            </Button>
          </Drawer.Footer>
        </Drawer.Content>
      </Drawer>
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Payment run",
})

export default PaymentRunPage
