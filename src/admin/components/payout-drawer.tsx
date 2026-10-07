import {
  Alert,
  Button,
  Checkbox,
  Drawer,
  Input,
  Label,
  Select,
  Text,
  Textarea,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { sdk } from "../lib/client"
import {
  CURRENCIES,
  currencyStep,
  errorMessage,
  formatMoney,
  today,
} from "../lib/format"
import { payoutOutcome } from "../lib/payout-outcome"
import { RepBalance } from "../lib/types"

const decimals = (currencyCode: string) =>
  currencyStep(currencyCode) === "1" ? 0 : 2

/**
 * Records one payout. The amount starts as what is payable, so the admin
 * confirms a number instead of working it out, and a message says what
 * the amount will do: pay in full, leave the rest due, or go beyond it.
 */
export const PayoutDrawer = ({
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
  const [touched, setTouched] = useState(false)
  const [paidAt, setPaidAt] = useState(today())
  const [reference, setReference] = useState("")
  const [asBonus, setAsBonus] = useState(false)
  const [bonusReason, setBonusReason] = useState("")
  const [error, setError] = useState<string | null>(null)
  const queryClient = useQueryClient()

  const { data: balance } = useQuery({
    queryKey: ["sales-rep-balance", repId],
    queryFn: () =>
      sdk.client.fetch<RepBalance>(`/admin/sales-reps/${repId}/balance`),
    enabled: open,
  })
  const current = balance?.balances.find((b) => b.currency_code === currency)
  const payable = current?.payable ?? 0
  const toRecover = current?.to_recover ?? 0

  useEffect(() => {
    if (open && !touched) {
      setAmount(payable > 0 ? String(payable) : "")
    }
  }, [open, touched, payable, currency])

  const parsed = Number(amount)
  const outcome = payoutOutcome({
    amount: parsed,
    payable,
    decimals: decimals(currency),
  })
  const money = (value: number) => formatMoney(value, currency)

  const save = useMutation({
    mutationFn: () =>
      sdk.client.fetch(`/admin/sales-reps/${repId}/payouts`, {
        method: "POST",
        body: {
          currency_code: currency,
          amount: parsed,
          paid_at: paidAt,
          reference: reference.trim() || null,
          bonus_reason: asBonus ? bonusReason.trim() : null,
        },
      }),
    onSuccess: () => {
      for (const key of [
        "sales-rep-balance",
        "sales-rep-statement",
        "commission-report",
        "payment-run",
        "rep-balances",
      ]) {
        queryClient.invalidateQueries({ queryKey: [key] })
      }
      toast.success("Payout recorded")
      setOpen(false)
    },
    onError: (e) => toast.error(errorMessage(e)),
  })

  const submit = () => {
    if (outcome.kind === "invalid") {
      return setError("Enter an amount above zero")
    }
    if (asBonus && outcome.kind === "over" && !bonusReason.trim()) {
      return setError("Give a reason for the bonus")
    }
    setError(null)
    save.mutate()
  }

  const reset = () => {
    setCurrency(currencies[0])
    setAmount("")
    setTouched(false)
    setPaidAt(today())
    setReference("")
    setAsBonus(false)
    setBonusReason("")
    setError(null)
  }

  return (
    <Drawer
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) reset()
      }}
    >
      <Drawer.Trigger asChild>
        <Button size="small" variant="secondary">
          Record payout
        </Button>
      </Drawer.Trigger>
      <Drawer.Content>
        <Drawer.Header>
          <Drawer.Title>Record payout</Drawer.Title>
        </Drawer.Header>
        <Drawer.Body className="flex flex-col gap-y-4 overflow-auto p-4">
          <Text size="small" className="text-ui-fg-subtle">
            Record a bank transfer you made to the rep. It counts against
            everything approved so far, whichever month that was earned in.
          </Text>

          {currencies.length > 1 && (
            <div className="flex flex-col gap-y-2">
              <Label>Currency</Label>
              <Select
                value={currency}
                onValueChange={(value) => {
                  setCurrency(value)
                  setTouched(false)
                }}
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
          )}

          <div className="bg-ui-bg-subtle border-ui-border-base flex flex-col gap-y-1 rounded-lg border px-4 py-3">
            <Text size="xsmall" leading="compact" className="text-ui-fg-subtle">
              Payable now
            </Text>
            <Text size="xlarge" leading="compact" weight="plus">
              {money(payable)}
            </Text>
            {toRecover > 0 && (
              <Text size="xsmall" leading="compact" className="text-ui-tag-orange-text">
                {money(toRecover)} was paid ahead and is netted first
              </Text>
            )}
          </div>

          <div className="flex flex-col gap-y-2">
            <Label htmlFor="payout-amount">Amount paid</Label>
            <Input
              id="payout-amount"
              type="number"
              min={0}
              step={currencyStep(currency)}
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value)
                setTouched(true)
                setError(null)
              }}
            />
          </div>

          {outcome.kind === "full" && (
            <Alert variant="success">Pays in full. Nothing is left due.</Alert>
          )}
          {outcome.kind === "short" && (
            <Alert variant="warning">
              Short by {money(outcome.difference)}. The remainder stays due and
              shows on the next run.
            </Alert>
          )}
          {outcome.kind === "over" && (
            <Alert variant="warning">
              {payable > 0
                ? `Over by ${money(outcome.difference)}.`
                : "Nothing is payable yet."}{" "}
              This is recorded as an advance and recovered from what the rep
              earns next.
            </Alert>
          )}

          {outcome.kind === "over" && payable > 0 && (
            <div className="flex flex-col gap-y-3">
              <div className="flex items-center gap-x-2">
                <Checkbox
                  id="payout-bonus"
                  checked={asBonus}
                  onCheckedChange={(checked) => setAsBonus(checked === true)}
                />
                <Label htmlFor="payout-bonus">
                  Record the extra {money(outcome.difference)} as a bonus
                  instead
                </Label>
              </div>
              {asBonus && (
                <div className="flex flex-col gap-y-2">
                  <Label htmlFor="payout-bonus-reason">Reason for the bonus</Label>
                  <Textarea
                    id="payout-bonus-reason"
                    value={bonusReason}
                    onChange={(e) => setBonusReason(e.target.value)}
                  />
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-y-2">
              <Label htmlFor="payout-date">Paid on</Label>
              <Input
                id="payout-date"
                type="date"
                value={paidAt}
                onChange={(e) => setPaidAt(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-y-2">
              <Label htmlFor="payout-reference">Reference (optional)</Label>
              <Input
                id="payout-reference"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </div>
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
            Record payout
          </Button>
        </Drawer.Footer>
      </Drawer.Content>
    </Drawer>
  )
}
