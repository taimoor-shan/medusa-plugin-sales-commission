import {
  Badge,
  Button,
  Container,
  Drawer,
  Heading,
  Input,
  Text,
  toast,
  usePrompt,
} from "@medusajs/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { sdk } from "../lib/client"
import { errorMessage } from "../lib/format"
import { PortalGrant, PortalState, SalesRep } from "../lib/types"

const copy = (text: string) =>
  navigator.clipboard
    .writeText(text)
    .then(() => toast.success("Link copied"))
    .catch(() => toast.error("Couldn't copy, select the link instead"))

export const PortalSection = ({
  rep,
  portal,
}: {
  rep: SalesRep
  portal: PortalState
}) => {
  const [granted, setGranted] = useState<PortalGrant | null>(null)
  const queryClient = useQueryClient()
  const prompt = usePrompt()
  const active = portal.status === "active"

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["sales-rep", rep.id] })

  const grant = useMutation({
    mutationFn: () =>
      sdk.client.fetch<PortalGrant>(`/admin/sales-reps/${rep.id}/portal-access`, {
        method: "POST",
        body: {},
      }),
    onSuccess: (result) => {
      refresh()
      setGranted(result)
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const revoke = useMutation({
    mutationFn: () =>
      sdk.client.fetch(`/admin/sales-reps/${rep.id}/portal-access`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      refresh()
      toast.success("Portal access ended")
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const confirmRevoke = async () => {
    const confirmed = await prompt({
      title: "End portal access?",
      description: `${rep.name} is signed out of the sales portal at once. You can give access again later, and they keep their password.`,
      confirmText: "End access",
      cancelText: "Cancel",
    })
    if (confirmed) {
      revoke.mutate()
    }
  }

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-x-2">
          <Heading level="h2">Sales portal</Heading>
          <Badge size="2xsmall" color={active ? "green" : "grey"}>
            {active ? "Has access" : "No access"}
          </Badge>
        </div>
        {active ? (
          <Button
            size="small"
            variant="secondary"
            isLoading={revoke.isPending}
            onClick={confirmRevoke}
          >
            End access
          </Button>
        ) : (
          <Button
            size="small"
            variant="secondary"
            disabled={!rep.is_active}
            isLoading={grant.isPending}
            onClick={() => grant.mutate()}
          >
            Give access
          </Button>
        )}
      </div>
      <div className="px-6 py-4">
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          {active
            ? `${rep.name} can sign in to the sales portal with ${rep.email} to see their clients, paid orders and payouts.`
            : rep.is_active
              ? `Gives ${rep.name} a login to see their clients, paid orders and payouts. They set their first password with "Forgot password" on the portal.`
              : "Reactivate this rep to give them portal access."}
        </Text>
      </div>

      <Drawer open={!!granted} onOpenChange={(open) => !open && setGranted(null)}>
        <Drawer.Content>
          <Drawer.Header>
            <Drawer.Title>Portal access given</Drawer.Title>
          </Drawer.Header>
          <Drawer.Body className="flex flex-col gap-y-4 overflow-auto p-4">
            <Text size="small" className="text-ui-fg-subtle">
              {rep.name} sets a first password with "Forgot password" on the
              portal: they enter {rep.email} and follow the link in the email
              that Medusa sends. Pass this link on:
            </Text>
            {granted?.forgot_password_url ? (
              <div className="flex items-center gap-x-2">
                <Input readOnly value={granted.forgot_password_url} />
                <Button
                  size="small"
                  variant="secondary"
                  onClick={() => copy(granted.forgot_password_url!)}
                >
                  Copy
                </Button>
              </div>
            ) : (
              <Text size="small" className="text-ui-fg-error">
                The portal URL isn't configured (SALES_PORTAL_URL), so there is
                no link to copy. Tell {rep.name} to open the portal's "Forgot
                password" page.
              </Text>
            )}
          </Drawer.Body>
          <Drawer.Footer>
            <Drawer.Close asChild>
              <Button size="small">Done</Button>
            </Drawer.Close>
          </Drawer.Footer>
        </Drawer.Content>
      </Drawer>
    </Container>
  )
}
