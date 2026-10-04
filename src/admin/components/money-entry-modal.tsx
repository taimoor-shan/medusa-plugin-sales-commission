import {
  Button,
  FocusModal,
  Heading,
  Input,
  Label,
  Select,
  Text,
  Textarea,
  toast,
} from "@medusajs/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { sdk } from "../lib/client"
import {
  CURRENCIES,
  errorMessage,
  recentPeriods,
  today,
} from "../lib/format"

type Kind = "adjustment" | "payout"

const COPY: Record<Kind, { button: string; title: string; description: string }> = {
  adjustment: {
    button: "Add adjustment",
    title: "Add commission adjustment",
    description:
      "Correct a month by hand, for example after a partial return. Use a negative amount to reduce the commission. The reason is shown to the rep in the sales portal. Adjustments can't be edited or deleted; add a reversing one to undo.",
  },
  payout: {
    button: "Record payout",
    title: "Record payout",
    description:
      "Record a bank transfer you made to the rep. The month is marked paid once payouts cover its total.",
  },
}

/** Create modal for a manual adjustment or a payout of one rep's month. */
export const MoneyEntryModal = ({
  kind,
  repId,
  period,
}: {
  kind: Kind
  repId: string
  period: string
}) => {
  const initial = {
    currency_code: "eur",
    amount: "",
    period,
    note: "",
    paid_at: today(),
  }
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const queryClient = useQueryClient()
  const copy = COPY[kind]

  const save = useMutation({
    mutationFn: () =>
      sdk.client.fetch(`/admin/sales-reps/${repId}/${kind}s`, {
        method: "POST",
        body:
          kind === "adjustment"
            ? {
                currency_code: form.currency_code,
                amount: Number(form.amount),
                period: form.period,
                reason: form.note,
              }
            : {
                currency_code: form.currency_code,
                amount: Number(form.amount),
                period: form.period,
                paid_at: form.paid_at,
                reference: form.note || null,
              },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sales-rep-statement", repId] })
      queryClient.invalidateQueries({ queryKey: ["commission-report"] })
      toast.success(kind === "adjustment" ? "Adjustment added" : "Payout recorded")
      setOpen(false)
    },
    onError: (e) => toast.error(errorMessage(e)),
  })

  const submit = () => {
    const amount = Number(form.amount)
    if (!form.amount || Number.isNaN(amount) || amount === 0) {
      return setError("Enter an amount")
    }
    if (kind === "payout" && amount < 0) {
      return setError("A payout must be more than zero")
    }
    if (kind === "adjustment" && !form.note.trim()) {
      return setError("A reason is required")
    }
    setError(null)
    save.mutate()
  }

  return (
    <FocusModal
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) {
          setForm(initial)
          setError(null)
        }
      }}
    >
      <FocusModal.Trigger asChild>
        <Button size="small" variant="secondary">
          {copy.button}
        </Button>
      </FocusModal.Trigger>
      <FocusModal.Content>
        <FocusModal.Header>
          <div className="flex items-center justify-end gap-x-2">
            <FocusModal.Close asChild>
              <Button size="small" variant="secondary" disabled={save.isPending}>
                Cancel
              </Button>
            </FocusModal.Close>
            <Button size="small" onClick={submit} isLoading={save.isPending}>
              Save
            </Button>
          </div>
        </FocusModal.Header>
        <FocusModal.Body className="flex flex-1 flex-col items-center overflow-y-auto py-16">
          <div className="flex w-full max-w-lg flex-col gap-y-6">
            <div className="flex flex-col gap-y-1">
              <FocusModal.Title asChild>
                <Heading>{copy.title}</Heading>
              </FocusModal.Title>
              <FocusModal.Description asChild>
                <Text size="small" className="text-ui-fg-subtle">
                  {copy.description}
                </Text>
              </FocusModal.Description>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-y-2">
                <Label>Month</Label>
                <Select
                  value={form.period}
                  onValueChange={(value) => setForm({ ...form, period: value })}
                >
                  <Select.Trigger>
                    <Select.Value />
                  </Select.Trigger>
                  <Select.Content>
                    {recentPeriods().map((p) => (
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
                  value={form.currency_code}
                  onValueChange={(value) =>
                    setForm({ ...form, currency_code: value })
                  }
                >
                  <Select.Trigger>
                    <Select.Value />
                  </Select.Trigger>
                  <Select.Content>
                    {CURRENCIES.map((code) => (
                      <Select.Item key={code} value={code}>
                        {code.toUpperCase()}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
              </div>
            </div>
            <div className="flex flex-col gap-y-2">
              <Label htmlFor={`${kind}-amount`}>Amount</Label>
              <Input
                id={`${kind}-amount`}
                type="number"
                step="0.01"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
              />
            </div>
            {kind === "payout" && (
              <div className="flex flex-col gap-y-2">
                <Label htmlFor="payout-date">Paid on</Label>
                <Input
                  id="payout-date"
                  type="date"
                  value={form.paid_at}
                  onChange={(e) => setForm({ ...form, paid_at: e.target.value })}
                />
              </div>
            )}
            <div className="flex flex-col gap-y-2">
              <Label htmlFor={`${kind}-note`}>
                {kind === "adjustment" ? "Reason" : "Reference or note (optional)"}
              </Label>
              <Textarea
                id={`${kind}-note`}
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
              />
            </div>
            {error && (
              <Text size="small" className="text-ui-fg-error">
                {error}
              </Text>
            )}
          </div>
        </FocusModal.Body>
      </FocusModal.Content>
    </FocusModal>
  )
}
