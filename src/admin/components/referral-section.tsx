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
import { Referral, SalesRep } from "../lib/types"

export const ReferralSection = ({
  repId,
  referral,
  referredReps,
}: {
  repId: string
  referral: Referral | null
  referredReps: Referral[]
}) => {
  const [open, setOpen] = useState(false)
  const [referrerId, setReferrerId] = useState("")
  const [rate, setRate] = useState("")
  const queryClient = useQueryClient()
  const prompt = usePrompt()

  // Only needed to pick a referrer, so it loads when the drawer opens
  const { data: reps } = useQuery({
    queryKey: ["sales-reps", "active-options"],
    queryFn: () =>
      sdk.client.fetch<{ sales_reps: SalesRep[] }>("/admin/sales-reps", {
        query: { is_active: "true", limit: 200, order: "name" },
      }),
    enabled: open,
  })

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["sales-rep"] })

  const save = useMutation({
    mutationFn: () =>
      sdk.client.fetch(`/admin/sales-reps/${repId}/referral`, {
        method: "POST",
        body: { referrer_sales_rep_id: referrerId, level2_rate: Number(rate) },
      }),
    onSuccess: () => {
      refresh()
      toast.success("Referral saved")
      setOpen(false)
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const end = useMutation({
    mutationFn: () =>
      sdk.client.fetch(`/admin/sales-reps/${repId}/referral`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      refresh()
      toast.success("Referral ended")
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const confirmEnd = async () => {
    const confirmed = await prompt({
      title: "End referral?",
      description:
        "The referrer stops earning Level 2 commission on orders placed today or later. Earlier days are not affected.",
      confirmText: "End referral",
      cancelText: "Cancel",
    })
    if (confirmed) {
      end.mutate()
    }
  }

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <Heading level="h2">Referral</Heading>
        <Button
          size="small"
          variant="secondary"
          onClick={() => {
            setReferrerId(referral?.referrer_sales_rep_id ?? "")
            setRate(referral ? String(referral.level2_rate) : "")
            setOpen(true)
          }}
        >
          <PencilSquare />
          {referral ? "Change" : "Set referrer"}
        </Button>
      </div>

      <div className="flex flex-col gap-y-1 px-6 py-4">
        {referral ? (
          <>
            <Text size="small" leading="compact" weight="plus">
              Referred by{" "}
              <Link
                to={`/sales-reps/${referral.referrer_sales_rep_id}`}
                className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
              >
                {referral.referrer?.name ?? "another rep"}
              </Link>
            </Text>
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              Level 2: {referral.level2_rate}% of this rep's client turnover,
              since {formatDate(referral.starts_at)}
              {referral.expires_at
                ? new Date(referral.expires_at) > new Date()
                  ? `, until ${formatDate(referral.expires_at)}`
                  : `. It ended on ${formatDate(referral.expires_at)}, so orders placed since earn nothing`
                : ", until you end it"}
            </Text>
            <div>
              <Button
                size="small"
                variant="transparent"
                className="-ml-3 mt-1"
                isLoading={end.isPending}
                onClick={confirmEnd}
              >
                End referral
              </Button>
            </div>
          </>
        ) : (
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Not referred by another rep.
          </Text>
        )}
      </div>

      <div className="flex flex-col gap-y-2 px-6 py-4">
        <Text size="small" leading="compact" weight="plus">
          Reps they referred
        </Text>
        {referredReps.length === 0 ? (
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            None
          </Text>
        ) : (
          referredReps.map((r) => (
            <div key={r.id} className="flex items-center justify-between">
              <Link
                to={`/sales-reps/${r.referred_sales_rep_id}`}
                className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
              >
                <Text size="small" leading="compact">
                  {r.referred?.name ?? r.referred_sales_rep_id}
                </Text>
              </Link>
              <Text size="small" leading="compact" className="text-ui-fg-subtle">
                {r.level2_rate}%
              </Text>
            </div>
          ))
        )}
      </div>

      <Drawer open={open} onOpenChange={setOpen}>
        <Drawer.Content>
          <Drawer.Header>
            <Drawer.Title>Referrer and Level 2 rate</Drawer.Title>
          </Drawer.Header>
          <Drawer.Body className="flex flex-col gap-y-4 overflow-auto p-4">
            <Text size="small" className="text-ui-fg-subtle">
              The referrer earns this percentage of the net turnover of this
              rep's clients, on top of this rep's own commission. It takes
              effect from the start of today (Budapest time); earlier days are
              not affected.
            </Text>
            <div className="flex flex-col gap-y-2">
              <Label>Referred by</Label>
              <Select value={referrerId} onValueChange={setReferrerId}>
                <Select.Trigger>
                  <Select.Value placeholder="Choose a sales rep" />
                </Select.Trigger>
                <Select.Content>
                  {(reps?.sales_reps ?? [])
                    .filter((rep) => rep.id !== repId)
                    .map((rep) => (
                      <Select.Item key={rep.id} value={rep.id}>
                        {rep.name}
                      </Select.Item>
                    ))}
                </Select.Content>
              </Select>
            </div>
            <div className="flex flex-col gap-y-2">
              <Label htmlFor="level2-rate">Level 2 rate (%)</Label>
              <Input
                id="level2-rate"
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
              <Button size="small" variant="secondary" disabled={save.isPending}>
                Cancel
              </Button>
            </Drawer.Close>
            <Button
              size="small"
              disabled={!referrerId || rate === ""}
              isLoading={save.isPending}
              onClick={() => save.mutate()}
            >
              Save
            </Button>
          </Drawer.Footer>
        </Drawer.Content>
      </Drawer>
    </Container>
  )
}
