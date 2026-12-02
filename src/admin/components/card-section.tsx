import { PencilSquare } from "@medusajs/icons"
import {
  Badge,
  Button,
  Container,
  Drawer,
  Heading,
  Input,
  Label,
  Switch,
  Text,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ReactNode, useState } from "react"
import { cardAddressError, suggestCardAddress } from "../lib/card-address"
import { sdk } from "../lib/client"
import { errorMessage } from "../lib/format"
import { AdminCard, CardReason, SalesRep } from "../lib/types"

/** Why the page is not public, and what brings it back */
const REASONS: Record<CardReason, string> = {
  off: "Switched off: nobody can open the page. Switch it on in Edit when the rep is ready.",
  rep_inactive:
    "The rep is deactivated, so the page is off. Reactivate them in Edit at the top of the page to bring it back.",
  no_address: "No address set: choose one in Edit to publish the page.",
}

/** What the card shows above the name while no title is set: the shop's own line (the storefront's DEFAULT_CARD_TITLE, keep in step) */
const DEFAULT_TITLE = "Persönliche Beratung"

const copy = (text: string) =>
  navigator.clipboard
    .writeText(text)
    .then(() => toast.success("Address copied"))
    .catch(() => toast.error("Couldn't copy, select the address instead"))

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="grid grid-cols-2 items-start px-6 py-4">
    <Text size="small" leading="compact" weight="plus">
      {label}
    </Text>
    <div className="min-w-0">{children}</div>
  </div>
)

const Value = ({ children }: { children: ReactNode }) => (
  <Text size="small" leading="compact" className="text-ui-fg-subtle">
    {children}
  </Text>
)

/** What the page's address starts with: the shop's address and /team/, or just /team/ while it is not known */
const addressPrefix = (card: AdminCard) =>
  card.url && card.slug
    ? card.url.slice(0, card.url.length - card.slug.length)
    : "/team/"

/**
 * The rep's digital business card: the page a printed QR code opens
 * (`<shop>/team/<address>`), with call, email, "save contact" and WhatsApp
 * buttons. It is built from the rep's own name, email and phone; here the
 * owner switches it on, chooses its address, the line above the name (the
 * rep's title) and the line under it, and decides whether it offers WhatsApp.
 * It starts off, so nobody's details go public before the owner says so.
 */
export const CardSection = ({ rep }: { rep: SalesRep }) => {
  const queryClient = useQueryClient()
  // Deactivating the rep (in the profile above) switches the page off, so the answer is asked again
  const queryKey = ["sales-rep-card", rep.id, rep.is_active]

  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    enabled: false,
    slug: "",
    title: "",
    region: "",
    whatsapp: true,
  })

  const { data: card, isLoading, error } = useQuery({
    queryKey,
    queryFn: () =>
      sdk.client
        .fetch<{ card: AdminCard }>(`/admin/sales-reps/${rep.id}/card`)
        .then((result) => result.card),
  })

  const save = useMutation({
    mutationFn: () =>
      sdk.client.fetch(`/admin/sales-reps/${rep.id}/card`, {
        method: "POST",
        body: {
          enabled: form.enabled,
          slug: form.slug.trim() || null,
          title: form.title.trim() || null,
          region: form.region.trim() || null,
          whatsapp: form.whatsapp,
        },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey })
      toast.success("Business card saved")
      setOpen(false)
    },
    onError: (failure) => toast.error(errorMessage(failure)),
  })

  const edit = (current: AdminCard) => {
    setForm({
      enabled: current.enabled,
      slug: current.slug ?? "",
      title: current.title ?? "",
      region: current.region ?? "",
      whatsapp: current.whatsapp,
    })
    setOpen(true)
  }

  const suggestion = suggestCardAddress(rep.name)
  const typedAddress = form.slug.trim().toLowerCase()
  const addressProblem = cardAddressError(form.slug)
  // Switching a card on is what needs an address; one that is on may be cleared
  const needsAddress = !!card && form.enabled && !card.enabled && !typedAddress
  const changesAddress = !!card?.slug && typedAddress !== card.slug

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-x-2">
          <Heading level="h2">Business card</Heading>
          {card && (
            <Badge size="2xsmall" color={card.live ? "green" : "grey"}>
              {card.live ? "On" : "Off"}
            </Badge>
          )}
        </div>
        {card && (
          <Button size="small" variant="secondary" onClick={() => edit(card)}>
            <PencilSquare />
            Edit
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="px-6 py-4">
          <Value>Loading…</Value>
        </div>
      ) : error || !card ? (
        <div className="px-6 py-4">
          <Text size="small" leading="compact" className="text-ui-fg-error">
            The business card could not be loaded.
          </Text>
        </div>
      ) : (
        <>
          {!card.live && card.reason && (
            <div className="px-6 py-4">
              <Value>{REASONS[card.reason]}</Value>
            </div>
          )}
          {/* The address is long, so it gets the whole row and wraps instead of being cut */}
          <div className="flex flex-col gap-y-2 px-6 py-4">
            <div className="flex items-center justify-between gap-x-2">
              <Text size="small" leading="compact" weight="plus">
                Address
              </Text>
              {card.url && (
                <Button
                  size="small"
                  variant="secondary"
                  onClick={() => copy(card.url!)}
                >
                  Copy
                </Button>
              )}
            </div>
            {card.url ? (
              <Text size="small" leading="compact" className="break-all">
                <a
                  href={card.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
                >
                  {card.url}
                </a>
              </Text>
            ) : card.slug ? (
              <Text size="small" leading="compact" className="text-ui-fg-error">
                The shop's address isn't configured (STOREFRONT_PUBLIC_URL), so
                there is no address to copy. The page is /team/{card.slug} on
                the shop.
              </Text>
            ) : (
              <Value>-</Value>
            )}
          </div>
          <Row label="Title">
            <Value>{card.title || `${DEFAULT_TITLE} (default)`}</Value>
          </Row>
          <Row label="Region">
            <Value>{card.region || "-"}</Value>
          </Row>
          <Row label="WhatsApp">
            <Value>
              {card.whatsapp ? "Offered next to the call button" : "Not offered"}
            </Value>
          </Row>
          <div className="px-6 py-4">
            <Value>
              The page shows {rep.name}'s name, email and phone to anyone who
              has the address. Change them in Edit at the top of the page.
            </Value>
          </div>
        </>
      )}

      <Drawer open={open} onOpenChange={setOpen}>
        <Drawer.Content>
          <Drawer.Header>
            <Drawer.Title>Edit business card</Drawer.Title>
          </Drawer.Header>
          <Drawer.Body className="flex flex-col gap-y-4 overflow-auto p-4">
            <div className="flex items-start justify-between gap-x-4">
              <div className="flex flex-col gap-y-1">
                <Label htmlFor="card-enabled">Show the business card</Label>
                <Text size="small" className="text-ui-fg-subtle">
                  Anyone with the address can see {rep.name}'s name, email and
                  phone. Switched off, nobody can open the page. To switch it
                  on, the card needs an address, and {rep.name}'s phone number
                  needs a country code, like +43 664 8241498.
                </Text>
              </div>
              <Switch
                id="card-enabled"
                className="shrink-0"
                checked={form.enabled}
                onCheckedChange={(checked) =>
                  setForm({ ...form, enabled: checked })
                }
              />
            </div>

            <div className="flex flex-col gap-y-2">
              <Label htmlFor="card-slug">Address</Label>
              <div className="flex items-center gap-x-2">
                {card && (
                  <Text
                    size="small"
                    leading="compact"
                    className="shrink-0 text-ui-fg-subtle"
                  >
                    {addressPrefix(card)}
                  </Text>
                )}
                <div className="min-w-0 flex-1">
                  <Input
                    id="card-slug"
                    value={form.slug}
                    placeholder={suggestion || "pirmin-troger"}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  />
                </div>
              </div>
              {suggestion && typedAddress !== suggestion && (
                <div>
                  <Button
                    size="small"
                    variant="secondary"
                    onClick={() => setForm({ ...form, slug: suggestion })}
                  >
                    Use suggestion
                  </Button>
                </div>
              )}
              {addressProblem && (
                <Text size="small" leading="compact" className="text-ui-fg-error">
                  {addressProblem}
                </Text>
              )}
              {needsAddress && (
                <Text size="small" leading="compact" className="text-ui-fg-error">
                  Set an address to switch the card on.
                </Text>
              )}
              {changesAddress && card?.slug && (
                <Text
                  size="small"
                  leading="compact"
                  className="text-ui-tag-orange-text"
                >
                  Changing the address breaks every printed QR code and shared
                  link to /team/{card.slug}
                </Text>
              )}
              <Text size="small" className="text-ui-fg-subtle">
                Lowercase letters, numbers and single hyphens, 3 to 60
                characters. Each address belongs to one rep, even while their
                card is off.
              </Text>
            </div>

            <div className="flex flex-col gap-y-2">
              <Label htmlFor="card-title">Title</Label>
              <Input
                id="card-title"
                value={form.title}
                maxLength={80}
                placeholder={DEFAULT_TITLE}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
              <Text size="small" className="text-ui-fg-subtle">
                The line above the name on the card, e.g. Sales Director. Left
                empty, the card shows {DEFAULT_TITLE}.
              </Text>
            </div>

            <div className="flex flex-col gap-y-2">
              <Label htmlFor="card-region">Region</Label>
              <Input
                id="card-region"
                value={form.region}
                placeholder="Sales Europe"
                onChange={(e) => setForm({ ...form, region: e.target.value })}
              />
              <Text size="small" className="text-ui-fg-subtle">
                Places separated by commas, e.g. Tirol, Österreich. It is the
                line under the name on the card.
              </Text>
            </div>

            <div className="flex items-start justify-between gap-x-4">
              <div className="flex flex-col gap-y-1">
                <Label htmlFor="card-whatsapp">Offer WhatsApp</Label>
                <Text size="small" className="text-ui-fg-subtle">
                  Adds a WhatsApp button next to the call button, using{" "}
                  {rep.name}'s phone number.
                </Text>
              </div>
              <Switch
                id="card-whatsapp"
                className="shrink-0"
                checked={form.whatsapp}
                onCheckedChange={(checked) =>
                  setForm({ ...form, whatsapp: checked })
                }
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
              onClick={() => save.mutate()}
              isLoading={save.isPending}
              disabled={!!addressProblem || needsAddress}
            >
              Save
            </Button>
          </Drawer.Footer>
        </Drawer.Content>
      </Drawer>
    </Container>
  )
}
