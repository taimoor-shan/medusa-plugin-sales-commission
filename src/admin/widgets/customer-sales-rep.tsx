import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types"
import { PencilSquare } from "@medusajs/icons"
import {
  Button,
  Container,
  Drawer,
  Heading,
  Input,
  Label,
  Select,
  Text,
  toast,
  usePrompt,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import { sdk } from "../lib/client"
import { errorMessage, formatDate } from "../lib/format"
import { Assignment, SalesRep } from "../lib/types"
import { Loading } from "../components/loading"

type AssignmentResponse = { current: Assignment | null; history: Assignment[] }

const CustomerSalesRepWidget = ({
  data: customer,
}: DetailWidgetProps<HttpTypes.AdminCustomer>) => {
  const [open, setOpen] = useState(false)
  const [repId, setRepId] = useState("")
  const [rate, setRate] = useState("")
  const queryClient = useQueryClient()
  const prompt = usePrompt()
  const queryKey = ["customer-sales-rep", customer.id]

  const { data, isLoading } = useQuery({
    queryKey,
    queryFn: () =>
      sdk.client.fetch<AssignmentResponse>(
        `/admin/customers/${customer.id}/sales-rep-assignment`
      ),
  })

  // Only needed to pick a rep, so it loads when the drawer opens
  const { data: reps } = useQuery({
    queryKey: ["sales-reps", "active-options"],
    queryFn: () =>
      sdk.client.fetch<{ sales_reps: SalesRep[] }>("/admin/sales-reps", {
        query: { is_active: "true", limit: 200, order: "name" },
      }),
    enabled: open,
  })

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey })
    queryClient.invalidateQueries({ queryKey: ["sales-rep-clients"] })
  }

  const assign = useMutation({
    mutationFn: () =>
      sdk.client.fetch(`/admin/customers/${customer.id}/sales-rep-assignment`, {
        method: "POST",
        body: { sales_rep_id: repId, commission_rate: Number(rate) },
      }),
    onSuccess: () => {
      refresh()
      toast.success("Sales rep saved")
      setOpen(false)
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const end = useMutation({
    mutationFn: () =>
      sdk.client.fetch(`/admin/customers/${customer.id}/sales-rep-assignment`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      refresh()
      toast.success("Assignment ended")
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const confirmEnd = async () => {
    const confirmed = await prompt({
      title: "End assignment?",
      description:
        "Orders placed today or later won't earn commission. Earlier orders keep theirs.",
      confirmText: "End assignment",
      cancelText: "Cancel",
    })
    if (confirmed) {
      end.mutate()
    }
  }

  const current = data?.current
  const past = data?.history.filter((a) => a.ends_at !== null) ?? []

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <Heading level="h2">Sales rep</Heading>
        <Button
          size="small"
          variant="secondary"
          onClick={() => {
            setRepId(current?.sales_rep?.id ?? "")
            setRate(current ? String(current.commission_rate) : "")
            setOpen(true)
          }}
        >
          <PencilSquare />
          {current ? "Change" : "Assign"}
        </Button>
      </div>

      <div className="flex flex-col gap-y-1 px-6 py-4">
        {isLoading ? (
          <Loading />
        ) : current ? (
          <>
            <Link
              to={`/sales-reps/${current.sales_rep?.id}`}
              className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
            >
              <Text size="small" leading="compact" weight="plus">
                {current.sales_rep?.name}
              </Text>
            </Link>
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              {current.commission_rate}% commission since{" "}
              {formatDate(current.starts_at)}
            </Text>
            {current.source === "link" && (
              <Text size="small" leading="compact" className="text-ui-fg-subtle">
                Joined through their client link
              </Text>
            )}
            <div>
              <Button
                size="small"
                variant="transparent"
                className="-ml-3 mt-1"
                isLoading={end.isPending}
                onClick={confirmEnd}
              >
                End assignment
              </Button>
            </div>
          </>
        ) : (
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            No sales rep assigned. Orders earn no commission.
          </Text>
        )}
      </div>

      {past.length > 0 && (
        <div className="flex flex-col gap-y-2 px-6 py-4">
          <Text size="small" leading="compact" weight="plus">
            History
          </Text>
          {past.map((a) => (
            <Text
              key={a.id}
              size="small"
              leading="compact"
              className="text-ui-fg-subtle"
            >
              {a.sales_rep?.name} · {a.commission_rate}% ·{" "}
              {formatDate(a.starts_at)} – {formatDate(a.ends_at!)}
            </Text>
          ))}
        </div>
      )}

      <Drawer open={open} onOpenChange={setOpen}>
        <Drawer.Content>
          <Drawer.Header>
            <Drawer.Title>Sales rep and commission rate</Drawer.Title>
          </Drawer.Header>
          <Drawer.Body className="flex flex-col gap-y-4 overflow-auto p-4">
            <Text size="small" className="text-ui-fg-subtle">
              Takes effect from the start of today (Budapest time), so orders
              placed earlier today count too. Earlier days keep the rep and
              rate they were placed with.
            </Text>
            <div className="flex flex-col gap-y-2">
              <Label>Sales rep</Label>
              <Select value={repId} onValueChange={setRepId}>
                <Select.Trigger>
                  <Select.Value placeholder="Choose a sales rep" />
                </Select.Trigger>
                <Select.Content>
                  {(reps?.sales_reps ?? []).map((rep) => (
                    <Select.Item key={rep.id} value={rep.id}>
                      {rep.name}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
            </div>
            <div className="flex flex-col gap-y-2">
              <Label htmlFor="commission-rate">Commission rate (%)</Label>
              <Input
                id="commission-rate"
                type="number"
                min={0}
                max={100}
                step="0.01"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
              />
            </div>
          </Drawer.Body>
          <Drawer.Footer>
            <Drawer.Close asChild>
              <Button size="small" variant="secondary" disabled={assign.isPending}>
                Cancel
              </Button>
            </Drawer.Close>
            <Button
              size="small"
              disabled={!repId || rate === ""}
              isLoading={assign.isPending}
              onClick={() => assign.mutate()}
            >
              Save
            </Button>
          </Drawer.Footer>
        </Drawer.Content>
      </Drawer>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "customer.details.side.after",
})

export default CustomerSalesRepWidget
