import {
  Badge,
  Button,
  Container,
  Drawer,
  Heading,
  Input,
  Label,
  Text,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { sdk } from "../lib/client"
import { errorMessage, formatDate, today } from "../lib/format"
import { FxRates } from "../lib/types"
import { Loading } from "./loading"

/**
 * The euro-forint rates commission is converted at. Rates come from the ECB
 * on working days; a day it is missing can be entered by hand.
 */
export const FxRatesSection = () => {
  const [open, setOpen] = useState(false)
  const [date, setDate] = useState(today())
  const [rate, setRate] = useState("")
  const [error, setError] = useState<string | null>(null)
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ["fx-rates"],
    queryFn: () => sdk.client.fetch<FxRates>("/admin/sales-commission/fx-rates"),
  })

  const add = useMutation({
    mutationFn: () =>
      sdk.client.fetch("/admin/sales-commission/fx-rates", {
        method: "POST",
        body: { rate_date: date, rate: Number(rate) },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fx-rates"] })
      toast.success("Rate added")
      setOpen(false)
      setRate("")
    },
    onError: (e) => toast.error(errorMessage(e)),
  })

  const submit = () => {
    if (!(Number(rate) > 0)) {
      return setError("Enter the forint per euro")
    }
    setError(null)
    add.mutate()
  }

  const latest = data?.rates[0]

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div className="flex flex-col gap-y-1">
          <Heading level="h2">Exchange rates</Heading>
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Commission is converted once, when it is earned, at the rate of that
            day. Reps paid in one currency see a single balance.
          </Text>
        </div>
        <Button size="small" variant="secondary" onClick={() => setOpen(true)}>
          Add a rate
        </Button>
      </div>

      {isLoading || !data ? (
        <Loading />
      ) : (
        <div className="flex flex-col gap-y-2 px-6 py-4">
          {latest ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Text size="small" leading="compact" weight="plus">
                1 EUR = {latest.rate} HUF
              </Text>
              <Text size="small" leading="compact" className="text-ui-fg-subtle">
                on {formatDate(latest.rate_date)}
              </Text>
              <Badge size="2xsmall" color={latest.source === "ecb" ? "green" : "orange"}>
                {latest.source === "ecb" ? "ECB" : "Entered by hand"}
              </Badge>
            </div>
          ) : (
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              No rate stored yet.{" "}
              {data.auto_fetch
                ? "The first one is fetched from the ECB when a rep paid in a different currency earns commission."
                : "Automatic fetching is off, so add one."}
            </Text>
          )}
          <Text size="xsmall" leading="compact" className="text-ui-fg-muted">
            {data.auto_fetch
              ? "Fetched from the ECB every working day."
              : "Automatic fetching is off. Enter each day's rate by hand."}
          </Text>
        </div>
      )}

      <Drawer open={open} onOpenChange={setOpen}>
        <Drawer.Content>
          <Drawer.Header>
            <Drawer.Title>Add an exchange rate</Drawer.Title>
          </Drawer.Header>
          <Drawer.Body className="flex flex-col gap-y-4 overflow-auto p-4">
            <Text size="small" className="text-ui-fg-subtle">
              Use this for a day the ECB rate is missing. A day that already has
              a rate can't be changed, and commission already earned keeps the
              rate it was earned at.
            </Text>
            <div className="flex flex-col gap-y-2">
              <Label htmlFor="fx-date">Day</Label>
              <Input
                id="fx-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-y-2">
              <Label htmlFor="fx-rate">Forint per euro</Label>
              <Input
                id="fx-rate"
                type="number"
                min={0}
                step="0.01"
                value={rate}
                onChange={(e) => {
                  setRate(e.target.value)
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
              <Button size="small" variant="secondary" disabled={add.isPending}>
                Cancel
              </Button>
            </Drawer.Close>
            <Button size="small" onClick={submit} isLoading={add.isPending}>
              Save
            </Button>
          </Drawer.Footer>
        </Drawer.Content>
      </Drawer>
    </Container>
  )
}
