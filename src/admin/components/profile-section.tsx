import { PencilSquare } from "@medusajs/icons"
import {
  Badge,
  Button,
  Container,
  Drawer,
  Heading,
  Input,
  Label,
  Select,
  Switch,
  Text,
  Textarea,
  toast,
} from "@medusajs/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { sdk } from "../lib/client"
import { clientRateError, parseClientRate } from "../lib/client-rate"
import { errorMessage } from "../lib/format"
import { SalesRep } from "../lib/types"
import { ClientRateField } from "./client-rate-field"

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="grid grid-cols-2 items-start px-6 py-4">
    <Text size="small" leading="compact" weight="plus">
      {label}
    </Text>
    <Text size="small" leading="compact" className="text-ui-fg-subtle">
      {value}
    </Text>
  </div>
)

export const ProfileSection = ({ rep }: { rep: SalesRep }) => {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(rep)
  const [clientRate, setClientRate] = useState(String(rep.default_client_rate ?? ""))
  const queryClient = useQueryClient()

  const update = useMutation({
    mutationFn: () =>
      sdk.client.fetch(`/admin/sales-reps/${rep.id}`, {
        method: "POST",
        body: {
          name: form.name,
          email: form.email,
          phone: form.phone || null,
          notes: form.notes || null,
          is_active: form.is_active,
          payout_currency_code: form.payout_currency_code,
          default_client_rate: parseClientRate(clientRate),
        },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sales-rep", rep.id] })
      queryClient.invalidateQueries({ queryKey: ["sales-reps"] })
      toast.success("Sales rep updated")
      setOpen(false)
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-x-2">
          <Heading>{rep.name}</Heading>
          <Badge size="2xsmall" color={rep.is_active ? "green" : "grey"}>
            {rep.is_active ? "Active" : "Inactive"}
          </Badge>
        </div>
        <Button
          size="small"
          variant="secondary"
          onClick={() => {
            setForm(rep)
            setClientRate(String(rep.default_client_rate ?? ""))
            setOpen(true)
          }}
        >
          <PencilSquare />
          Edit
        </Button>
      </div>
      <Row label="Email" value={rep.email} />
      <Row label="Phone" value={rep.phone || "-"} />
      <Row
        label="Paid in"
        value={
          rep.payout_currency_code
            ? rep.payout_currency_code.toUpperCase()
            : "Each currency as earned"
        }
      />
      <Row
        label="New clients"
        value={
          rep.default_client_rate === null || rep.default_client_rate === undefined
            ? "Client link off: no standard rate"
            : `${rep.default_client_rate}% for clients who join through their link`
        }
      />
      <Row label="Notes" value={rep.notes || "-"} />

      <Drawer open={open} onOpenChange={setOpen}>
        <Drawer.Content>
          <Drawer.Header>
            <Drawer.Title>Edit sales rep</Drawer.Title>
          </Drawer.Header>
          <Drawer.Body className="flex flex-col gap-y-4 overflow-auto p-4">
            <div className="flex flex-col gap-y-2">
              <Label htmlFor="edit-name">Name</Label>
              <Input
                id="edit-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-y-2">
              <Label htmlFor="edit-email">Email</Label>
              <Input
                id="edit-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-y-2">
              <Label htmlFor="edit-phone">Phone</Label>
              <Input
                id="edit-phone"
                value={form.phone ?? ""}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-y-2">
              <Label>Paid in</Label>
              <Select
                value={form.payout_currency_code ?? "as-earned"}
                onValueChange={(value) =>
                  setForm({
                    ...form,
                    payout_currency_code: value === "as-earned" ? null : value,
                  })
                }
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
                With one currency, commission earned in the other is converted
                once, when it is earned, at the ECB rate of that day. What is
                already earned stays in the currency it was earned in.
              </Text>
            </div>
            <ClientRateField
              id="edit-client-rate"
              value={clientRate}
              onChange={setClientRate}
            />
            <div className="flex flex-col gap-y-2">
              <Label htmlFor="edit-notes">Notes</Label>
              <Textarea
                id="edit-notes"
                value={form.notes ?? ""}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>
            <div className="flex items-start justify-between gap-x-4">
              <div className="flex flex-col gap-y-1">
                <Label htmlFor="edit-active">Active</Label>
                <Text size="small" className="text-ui-fg-subtle">
                  Inactive reps can't get new clients or referrals. Their
                  current clients keep earning until you move them.
                </Text>
              </div>
              <Switch
                id="edit-active"
                checked={form.is_active}
                onCheckedChange={(checked) =>
                  setForm({ ...form, is_active: checked })
                }
              />
            </div>
          </Drawer.Body>
          <Drawer.Footer>
            <Drawer.Close asChild>
              <Button size="small" variant="secondary" disabled={update.isPending}>
                Cancel
              </Button>
            </Drawer.Close>
            <Button
              size="small"
              onClick={() => update.mutate()}
              isLoading={update.isPending}
              disabled={!!clientRateError(clientRate)}
            >
              Save
            </Button>
          </Drawer.Footer>
        </Drawer.Content>
      </Drawer>
    </Container>
  )
}
