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
import { useNavigate } from "react-router-dom"
import { sdk } from "../lib/client"
import { clientRateError, parseClientRate } from "../lib/client-rate"
import { errorMessage } from "../lib/format"
import { SalesRep } from "../lib/types"
import { ClientRateField } from "./client-rate-field"

const EMPTY = {
  name: "",
  email: "",
  phone: "",
  notes: "",
  payout: "as-earned",
  client_rate: "",
}

export const CreateSalesRepModal = () => {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState<Partial<typeof EMPTY>>({})
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const create = useMutation({
    mutationFn: () =>
      sdk.client.fetch<{ sales_rep: SalesRep }>("/admin/sales-reps", {
        method: "POST",
        body: {
          name: form.name,
          email: form.email,
          phone: form.phone || null,
          notes: form.notes || null,
          payout_currency_code: form.payout === "as-earned" ? null : form.payout,
          default_client_rate: parseClientRate(form.client_rate),
        },
      }),
    onSuccess: ({ sales_rep }) => {
      queryClient.invalidateQueries({ queryKey: ["sales-reps"] })
      toast.success(`${sales_rep.name} was added`)
      setOpen(false)
      setForm(EMPTY)
      navigate(`/sales-reps/${sales_rep.id}`)
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const submit = () => {
    const next: Partial<typeof EMPTY> = {}
    if (!form.name.trim()) next.name = "Name is required"
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) next.email = "Enter a valid email"
    const rateError = clientRateError(form.client_rate)
    if (rateError) next.client_rate = rateError
    setErrors(next)
    if (!Object.keys(next).length) {
      create.mutate()
    }
  }

  const field = (key: keyof typeof EMPTY) => ({
    value: form[key],
    onChange: (
      e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => {
      setForm({ ...form, [key]: e.target.value })
      setErrors({ ...errors, [key]: undefined })
    },
  })

  return (
    <FocusModal open={open} onOpenChange={setOpen}>
      <FocusModal.Trigger asChild>
        <Button size="small">Create</Button>
      </FocusModal.Trigger>
      <FocusModal.Content>
        <FocusModal.Header>
          <div className="flex items-center justify-end gap-x-2">
            <FocusModal.Close asChild>
              <Button size="small" variant="secondary" disabled={create.isPending}>
                Cancel
              </Button>
            </FocusModal.Close>
            <Button size="small" onClick={submit} isLoading={create.isPending}>
              Save
            </Button>
          </div>
        </FocusModal.Header>
        <FocusModal.Body className="flex flex-1 flex-col items-center overflow-y-auto py-16">
          <div className="flex w-full max-w-lg flex-col gap-y-6">
            <div className="flex flex-col gap-y-1">
              <FocusModal.Title asChild>
                <Heading>Create sales rep</Heading>
              </FocusModal.Title>
              <FocusModal.Description asChild>
                <Text size="small" className="text-ui-fg-subtle">
                  Add a salesperson. You can assign clients and upload their
                  contract afterwards.
                </Text>
              </FocusModal.Description>
            </div>
            <div className="flex flex-col gap-y-2">
              <Label htmlFor="rep-name">Name</Label>
              <Input id="rep-name" {...field("name")} />
              {errors.name && (
                <Text size="small" className="text-ui-fg-error">
                  {errors.name}
                </Text>
              )}
            </div>
            <div className="flex flex-col gap-y-2">
              <Label htmlFor="rep-email">Email</Label>
              <Input id="rep-email" type="email" {...field("email")} />
              {errors.email && (
                <Text size="small" className="text-ui-fg-error">
                  {errors.email}
                </Text>
              )}
            </div>
            <div className="flex flex-col gap-y-2">
              <Label htmlFor="rep-phone">Phone (optional)</Label>
              <Input id="rep-phone" {...field("phone")} />
            </div>
            <div className="flex flex-col gap-y-2">
              <Label>Paid in</Label>
              <Select
                value={form.payout}
                onValueChange={(value) => setForm({ ...form, payout: value })}
              >
                <Select.Trigger>
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  <Select.Item value="as-earned">Each currency as earned</Select.Item>
                  <Select.Item value="eur">EUR</Select.Item>
                  <Select.Item value="huf">HUF</Select.Item>
                </Select.Content>
              </Select>
              <Text size="small" className="text-ui-fg-subtle">
                Choose one currency to get a single balance and one payout.
                Commission in the other currency is converted when it is earned.
              </Text>
            </div>
            <ClientRateField
              id="rep-client-rate"
              value={form.client_rate}
              onChange={(client_rate) => setForm({ ...form, client_rate })}
            />
            <div className="flex flex-col gap-y-2">
              <Label htmlFor="rep-notes">Notes (optional)</Label>
              <Textarea id="rep-notes" {...field("notes")} />
            </div>
          </div>
        </FocusModal.Body>
      </FocusModal.Content>
    </FocusModal>
  )
}
