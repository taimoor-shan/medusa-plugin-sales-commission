import {
  Badge,
  Button,
  Container,
  Heading,
  Input,
  Text,
  toast,
  usePrompt,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { sdk } from "../lib/client"
import { errorMessage, formatDate } from "../lib/format"
import { AdminClientLink, ClientLinkOutcome, SalesRep } from "../lib/types"

const OUTCOME_BADGES: Record<
  ClientLinkOutcome,
  { label: string; color: "green" | "orange" | "grey" }
> = {
  credited: { label: "Linked", color: "green" },
  no_rate: { label: "Not linked: no rate set", color: "orange" },
  rep_inactive: { label: "Not linked: rep was inactive", color: "orange" },
  own_account: { label: "Not linked: their own account", color: "grey" },
  existing_client: { label: "Not linked: already a client", color: "grey" },
  unknown_code: { label: "Not linked: unknown link", color: "grey" },
}

const copy = (text: string) =>
  navigator.clipboard
    .writeText(text)
    .then(() => toast.success("Link copied"))
    .catch(() => toast.error("Couldn't copy, select the link instead"))

/**
 * The rep's client link: what they send to someone new so that whoever signs
 * up through it, or buys through it, is linked to them. Here the owner sees
 * the link, whether it is on, and what became of the latest people who used it.
 */
export const ClientLinkSection = ({ rep }: { rep: SalesRep }) => {
  const queryClient = useQueryClient()
  const prompt = usePrompt()
  const queryKey = ["sales-rep-client-link", rep.id]

  const { data, isLoading, error } = useQuery({
    queryKey,
    queryFn: () =>
      sdk.client
        .fetch<{ client_link: AdminClientLink }>(
          `/admin/sales-reps/${rep.id}/client-link`
        )
        .then((result) => result.client_link),
  })

  const renew = useMutation({
    mutationFn: () =>
      sdk.client.fetch(`/admin/sales-reps/${rep.id}/client-link`, {
        method: "POST",
        body: {},
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey })
      toast.success("New link made")
    },
    onError: (failure) => toast.error(errorMessage(failure)),
  })

  const confirmRenew = async () => {
    const confirmed = await prompt({
      title: "Make a new link?",
      description: `${rep.name}'s current link stops working at once, so send them the new one. Clients who already joined through it stay linked. Anyone who opens the old link later is not linked to ${rep.name}.`,
      confirmText: "Make new link",
      cancelText: "Cancel",
    })
    if (confirmed) {
      renew.mutate()
    }
  }

  const link = data ?? null

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-x-2">
          <Heading level="h2">Client link</Heading>
          {link && (
            <Badge size="2xsmall" color={link.active ? "green" : "grey"}>
              {link.active ? "On" : "Off"}
            </Badge>
          )}
        </div>
        {link && (
          <Button
            size="small"
            variant="secondary"
            isLoading={renew.isPending}
            onClick={confirmRenew}
          >
            New link
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-y-3 px-6 py-4">
        {isLoading ? (
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Loading…
          </Text>
        ) : error || !link ? (
          <Text size="small" leading="compact" className="text-ui-fg-error">
            The client link could not be loaded.
          </Text>
        ) : (
          <>
            {link.link ? (
              <div className="flex items-center gap-x-2">
                <div className="min-w-0 flex-1">
                  <Input readOnly value={link.link} aria-label="Client link" />
                </div>
                <Button
                  size="small"
                  variant="secondary"
                  onClick={() => copy(link.link!)}
                >
                  Copy
                </Button>
              </div>
            ) : (
              <Text size="small" leading="compact" className="text-ui-fg-error">
                The shop's address isn't configured (STOREFRONT_PUBLIC_URL), so
                there is no address to copy. The link is the shop's address
                followed by /?ref={link.code}
              </Text>
            )}

            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              {link.active
                ? `A client who signs up through this link, or buys through it, is linked to ${rep.name} and earns them ${link.rate}% on their paid orders, from the day they join. ${rep.name} can add the code to any page of the shop, a product included, from the sales portal.`
                : link.reason === "rep_inactive"
                  ? `Off: ${rep.name} is deactivated, so new clients are not linked to them. Reactivate them in Edit to switch it on.`
                  : `Off: ${rep.name} has no standard rate for new clients. Set one in Edit and the link starts working. Anyone who joins while it is off is not linked.`}
            </Text>
          </>
        )}
      </div>

      {link && link.claims.length > 0 && (
        <div className="flex flex-col divide-y">
          <Text
            size="small"
            leading="compact"
            weight="plus"
            className="px-6 py-3"
          >
            Latest sign-ups through the link
          </Text>
          {link.claims.map((claim) => {
            const badge = OUTCOME_BADGES[claim.outcome]

            return (
              <div
                key={claim.id}
                className="flex items-center justify-between gap-x-4 px-6 py-3"
              >
                <div className="min-w-0">
                  <Text size="small" leading="compact" className="truncate">
                    {claim.client_name || claim.client_email}
                  </Text>
                  <Text
                    size="small"
                    leading="compact"
                    className="truncate text-ui-fg-subtle"
                  >
                    {claim.client_email} · {formatDate(claim.created_at)}
                  </Text>
                </div>
                <Badge size="2xsmall" color={badge?.color ?? "grey"}>
                  {badge?.label ?? claim.outcome}
                </Badge>
              </div>
            )
          })}
          <Text
            size="small"
            leading="compact"
            className="px-6 py-3 text-ui-fg-subtle"
          >
            Anyone who was not linked can still be assigned to a rep by hand,
            on their customer page.
          </Text>
        </div>
      )}
    </Container>
  )
}
