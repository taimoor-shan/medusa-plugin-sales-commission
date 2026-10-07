import {
  Button,
  Drawer,
  Input,
  Label,
  Select,
  Text,
  Textarea,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { sdk } from "../lib/client"
import {
  CURRENCIES,
  currencyStep,
  currentPeriod,
  errorMessage,
  recentPeriods,
} from "../lib/format"
import { PeriodStatus } from "../lib/types"

/**
 * A manual, signed correction with a reason. It goes in a month that is still
 * open: an approved month never changes.
 */
export const AdjustmentDrawer = ({
  repId,
  payoutCurrency,
}: {
  repId: string
  payoutCurrency: string | null
}) => {
  const currencies = payoutCurrency ? [payoutCurrency] : CURRENCIES
  const [open, setOpen] = useState(false)
  const [currency, setCurrency] = useState(currencies[0])
  const [amount, setAmount] = useState("")
  const [period, setPeriod] = useState(currentPeriod())
  const [reason, setReason] = useState("")
  const [error, setError] = useState<string | null>(null)
  const queryClient = useQueryClient()

  const { data: status } = useQuery({
    queryKey: ["periods"],
    queryFn: () => sdk.client.fetch<PeriodStatus>("/admin/sales-commission/periods"),
    enabled: open,
  })
  const openMonths = recentPeriods().filter(
    (p) => !status?.approved_through || p.value > status.approved_through
  )

  const save = useMutation({
    mutationFn: () =>
      sdk.client.fetch(`/admin/sales-reps/${repId}/adjustments`, {
        method: "POST",
        body: {
          currency_code: currency,
          amount: Number(amount),
          period,
          reason: reason.trim(),
        },
      }),
    onSuccess: () => {
      for (const key of [
        "sales-rep-balance",
        "sales-rep-statement",
        "commission-report",
        "payment-run",
      ]) {
        queryClient.invalidateQueries({ queryKey: [key] })
      }
      toast.success("Adjustment added")
      setOpen(false)
    },
    onError: (e) => toast.error(errorMessage(e)),
  })

  const submit = () => {
    const value = Number(amount)
    if (!amount || Number.isNaN(value) || value === 0) {
      return setError("Enter an amount")
    }
    if (!reason.trim()) {
      return setError("A reason is required")
    }
    setError(null)
    save.mutate()
  }

  return (
    <Drawer
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) {
          setCurrency(currencies[0])
          setAmount("")
          setPeriod(currentPeriod())
          setReason("")
          setError(null)
        }
      }}
    >
      <Drawer.Trigger asChild>
        <Button size="small" variant="secondary">
          Add adjustment
        </Button>
      </Drawer.Trigger>
      <Drawer.Content>
        <Drawer.Header>
          <Drawer.Title>Add commission adjustment</Drawer.Title>
        </Drawer.Header>
        <Drawer.Body className="flex flex-col gap-y-4 overflow-auto p-4">
          <Text size="small" className="text-ui-fg-subtle">
            Correct what a rep earned, for example after a partial return. Use
            a negative amount to reduce it. The reason is shown to the rep.
            Adjustments can't be edited or deleted; add a reversing one to undo.
          </Text>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-y-2">
              <Label>Month</Label>
              <Select value={period} onValueChange={setPeriod}>
                <Select.Trigger>
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  {openMonths.map((p) => (
                    <Select.Item key={p.value} value={p.value}>
                      {p.label}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
            </div>
            <div className="flex flex-col gap-y-2">
              <Label>Currency</Label>
              <Select
                value={currency}
                onValueChange={setCurrency}
                disabled={currencies.length === 1}
              >
                <Select.Trigger>
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  {currencies.map((code) => (
                    <Select.Item key={code} value={code}>
                      {code.toUpperCase()}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
            </div>
          </div>
          <div className="flex flex-col gap-y-2">
            <Label htmlFor="adjustment-amount">Amount</Label>
            <Input
              id="adjustment-amount"
              type="number"
              step={currencyStep(currency)}
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value)
                setError(null)
              }}
            />
          </div>
          <div className="flex flex-col gap-y-2">
            <Label htmlFor="adjustment-reason">Reason</Label>
            <Textarea
              id="adjustment-reason"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value)
                setError(null)
              }}
            />
          </div>
          {error && (
            <Text size="small" className="text-ui-fg-error">
              {error}
            </Text>
          )}
        </Drawer.Body>
        <Drawer.Footer>
          <Drawer.Close asChild>
            <Button size="small" variant="secondary" disabled={save.isPending}>
              Cancel
            </Button>
          </Drawer.Close>
          <Button size="small" onClick={submit} isLoading={save.isPending}>
            Save
          </Button>
        </Drawer.Footer>
      </Drawer.Content>
    </Drawer>
  )
}
