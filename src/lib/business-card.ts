/**
 * Business cards: the page a rep's printed QR code opens.
 *
 * The owner switches a rep's card on in the admin and gives it an address. The
 * storefront then serves `<shop>/team/<address>` and a "save contact" file
 * from what the rep record holds: name, email and phone, plus the card's own
 * title, region and WhatsApp switch. The card is public, so everything that leaves
 * the backend for it is built here from named fields, never copied whole from
 * the rep: a note or a payout currency added to the rep later cannot leak.
 */

export const CARD_SLUG_MIN = 3
export const CARD_SLUG_MAX = 60

/** Lowercase letters and digits, single hyphens between them */
const SLUG_SHAPE = /^[a-z0-9]+(-[a-z0-9]+)*$/

/**
 * The address in what an admin or a visitor sent: trimmed and lowercased.
 * Null when it isn't an address: a dot or a slash would make the storefront
 * treat the page as a file or another route, so only letters, digits and
 * single hyphens pass, 3 to 60 characters.
 */
export const normalizeCardSlug = (value: unknown): string | null => {
  if (typeof value !== "string") {
    return null
  }
  const slug = value.trim().toLowerCase()

  return slug.length >= CARD_SLUG_MIN &&
    slug.length <= CARD_SLUG_MAX &&
    SLUG_SHAPE.test(slug)
    ? slug
    : null
}

/**
 * The phone as `+` and digits, or null when it isn't an international number
 * (or there is none). Spaces, brackets and dashes (typographic ones from a
 * pasted PDF too) are ignored and a leading `00` reads as `+`: after that it
 * must be `+` and 8 to 15 digits. A number like `0664 8241498` has no country
 * code, so a visitor abroad couldn't dial it, and a link built from it would
 * be wrong. The check cannot tell a right number from a wrong one of the right
 * length.
 */
export const normalizeCardPhone = (
  value: string | null | undefined
): string | null => {
  if (typeof value !== "string") {
    return null
  }
  let phone = value.replace(/[\s()\-‐-―]/g, "")
  if (phone.startsWith("00")) {
    phone = `+${phone.slice(2)}`
  }

  return /^\+\d{8,15}$/.test(phone) ? phone : null
}

/** Why a card is not public, in the order the owner would ask. */
export type CardReason = "off" | "rep_inactive" | "no_address"

/**
 * Whether the card is public. It needs the switch on, an active rep and an
 * address; a deleted rep never reaches this, because lookups leave deleted
 * records out.
 */
export const cardStatus = (rep: {
  card_enabled: boolean
  is_active: boolean
  card_slug: string | null
}): { live: boolean; reason: CardReason | null } => {
  if (!rep.card_enabled) {
    return { live: false, reason: "off" }
  }
  if (!rep.is_active) {
    return { live: false, reason: "rep_inactive" }
  }
  if (!rep.card_slug) {
    return { live: false, reason: "no_address" }
  }

  return { live: true, reason: null }
}

/** A line of the card as the admin typed it: whitespace tidied, nothing left means none */
const cardLine = (value: string | null | undefined): string | null => {
  if (typeof value !== "string") {
    return null
  }
  const line = value.replace(/\s+/g, " ").trim()

  return line || null
}

/**
 * The line under the name, as the admin typed it: places separated by commas
 * (`Tirol, Österreich`). Whitespace is tidied; nothing left means none.
 */
export const cardRegion = (value: string | null | undefined): string | null =>
  cardLine(value)

/**
 * The line above the name, the rep's title as the admin typed it (`Sales
 * Director`). Whitespace is tidied; nothing left means none, and the shop then
 * shows its own line, `Persönliche Beratung`.
 */
export const cardTitle = (value: string | null | undefined): string | null =>
  cardLine(value)

/** What anyone with the card's address may see: exactly these six fields. */
export type PublicCard = {
  name: string
  email: string
  /** As the owner typed it; the storefront cleans it for call links */
  phone: string | null
  /** The line above the name; null when the owner set none */
  title: string | null
  region: string | null
  whatsapp: boolean
}

export const publicCard = (rep: {
  name: string
  email: string
  phone?: string | null
  card_title?: string | null
  card_region?: string | null
  card_whatsapp: boolean
}): PublicCard => ({
  name: rep.name,
  email: rep.email,
  phone: rep.phone?.trim() || null,
  title: cardTitle(rep.card_title),
  region: cardRegion(rep.card_region),
  whatsapp: rep.card_whatsapp,
})

/** What the team page lists for each live card: just enough to find and open it. */
export type ListedCard = {
  slug: string
  name: string
  region: string | null
}

export const listedCard = (rep: {
  name: string
  card_slug: string
  card_region?: string | null
}): ListedCard => ({
  slug: rep.card_slug,
  name: rep.name,
  region: cardRegion(rep.card_region),
})

/** The page's address on the shop, for the owner to open and copy. */
export const cardUrl = (
  storefrontUrl: string | null | undefined,
  slug: string | null | undefined
): string | null =>
  storefrontUrl && slug
    ? `${storefrontUrl.replace(/\/+$/, "")}/team/${slug}`
    : null
