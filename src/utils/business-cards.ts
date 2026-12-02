import { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"
import {
  CardReason,
  cardRegion,
  cardStatus,
  cardTitle,
  cardUrl,
  ListedCard,
  listedCard,
  normalizeCardPhone,
  normalizeCardSlug,
  PublicCard,
  publicCard,
} from "../lib/business-card"
import { SALES_COMMISSION_MODULE } from "../modules/sales-commission"
import SalesCommissionModuleService from "../modules/sales-commission/service"

/**
 * The public card at an address, or null. A card is live when its switch is
 * on and its rep is active and not deleted; any other case, and an address
 * nobody has, answers the same null, so nobody learns which addresses exist
 * by trying them. What is not an address at all is turned away without asking
 * the database.
 */
export const findLiveCard = async (
  service: SalesCommissionModuleService,
  slug: unknown
): Promise<PublicCard | null> => {
  const card_slug = normalizeCardSlug(slug)
  if (!card_slug) {
    return null
  }

  const [rep] = await service.listSalesReps(
    { card_slug, card_enabled: true, is_active: true },
    { take: 1 }
  )

  return rep ? publicCard(rep) : null
}

/**
 * Every live card, for the team page: just what is needed to list and open
 * each one, by name from A to Z whatever the case, and by address when two
 * reps share a name, so the page never reshuffles between visits. All of them
 * are asked for (`take: null`), and the order is made here, because the
 * database sorts capitals apart from small letters.
 */
export const listLiveCards = async (
  service: SalesCommissionModuleService
): Promise<ListedCard[]> => {
  const reps = await service.listSalesReps(
    { card_enabled: true, is_active: true, card_slug: { $ne: null } },
    { take: null }
  )

  return reps
    .flatMap((rep) =>
      rep.card_slug
        ? [
            listedCard({
              name: rep.name,
              card_slug: rep.card_slug,
              card_region: rep.card_region,
            }),
          ]
        : []
    )
    .sort(
      (a, b) =>
        a.name.localeCompare(b.name, "de", { sensitivity: "base" }) ||
        a.slug.localeCompare(b.slug)
    )
}

/** What the owner can change on a card. Whatever is left out stays as it is. */
export type CardUpdate = {
  id: string
  enabled?: boolean
  /** Null or empty clears the address */
  slug?: string | null
  /** Null or empty clears the title, and the shop shows its own line */
  title?: string | null
  /** Null or empty clears the region */
  region?: string | null
  whatsapp?: boolean
}

/** A rep's card settings as they were, to put them back */
export type CardSnapshot = {
  id: string
  card_enabled: boolean
  card_slug: string | null
  card_title: string | null
  card_region: string | null
  card_whatsapp: boolean
}

/**
 * Why the owner's change was refused, as the `code` of the error: the admin
 * shows the message, and a caller can tell the cases apart by the code.
 */
export type CardErrorCode =
  | "address_invalid"
  | "address_taken"
  | "phone_not_international"

const cardError = (message: string, code: CardErrorCode) =>
  new MedusaError(MedusaError.Types.INVALID_DATA, message, code)

/**
 * Saves the owner's change to a rep's card and returns what was there before.
 *
 * The address is tidied (`normalizeCardSlug`) and must be one, and no other
 * rep may hold it (a deleted rep gives it up; a rep whose card is off keeps
 * it, so a printed code never opens someone else's card). Switching a card
 * on is the one moment it goes public, so that is where it is checked: it
 * needs an address, and a rep who has a phone needs it written with a country
 * code, because the card's call and WhatsApp buttons are built from it. A
 * card that is already on is not checked again, so the owner can still fix a
 * region while a phone number is waiting to be corrected, and switching off
 * is never refused.
 */
export const applyCardUpdate = async (
  service: SalesCommissionModuleService,
  input: CardUpdate
): Promise<CardSnapshot> => {
  const rep = await service.retrieveSalesRep(input.id)
  const previous: CardSnapshot = {
    id: rep.id,
    card_enabled: rep.card_enabled,
    card_slug: rep.card_slug,
    card_title: rep.card_title,
    card_region: rep.card_region,
    card_whatsapp: rep.card_whatsapp,
  }

  const changes: Partial<Omit<CardSnapshot, "id">> = {}

  if (input.slug !== undefined) {
    const typed = typeof input.slug === "string" ? input.slug.trim() : ""
    if (!typed) {
      changes.card_slug = null
    } else {
      const slug = normalizeCardSlug(typed)
      if (!slug) {
        throw cardError(
          "The address can have lowercase letters, numbers and single hyphens, 3 to 60 characters, like pirmin-troger",
          "address_invalid"
        )
      }
      const [holder] = await service.listSalesReps(
        { card_slug: slug },
        { take: 1, select: ["id"] }
      )
      if (holder && holder.id !== rep.id) {
        throw cardError(
          `Another rep already has the address ${slug}`,
          "address_taken"
        )
      }
      changes.card_slug = slug
    }
  }
  if (input.title !== undefined) {
    changes.card_title = cardTitle(input.title)
  }
  if (input.region !== undefined) {
    changes.card_region = cardRegion(input.region)
  }
  if (input.whatsapp !== undefined) {
    changes.card_whatsapp = input.whatsapp
  }
  if (input.enabled !== undefined) {
    changes.card_enabled = input.enabled
  }

  if (input.enabled === true && !rep.card_enabled) {
    const slug = "card_slug" in changes ? changes.card_slug : rep.card_slug
    if (!slug) {
      throw cardError(
        "Set an address before switching the card on",
        "address_invalid"
      )
    }
    if (rep.phone?.trim() && !normalizeCardPhone(rep.phone)) {
      throw cardError(
        "The rep's phone number needs a country code, like +43 664 8241498. Change it in the rep's details before switching the card on",
        "phone_not_international"
      )
    }
  }

  await service.updateSalesReps({ id: rep.id, ...changes })

  return previous
}

/** Puts a rep's card settings back as `applyCardUpdate` found them. */
export const restoreCard = async (
  service: SalesCommissionModuleService,
  previous: CardSnapshot
): Promise<void> => {
  await service.updateSalesReps({
    id: previous.id,
    card_enabled: previous.card_enabled,
    card_slug: previous.card_slug,
    card_title: previous.card_title,
    card_region: previous.card_region,
    card_whatsapp: previous.card_whatsapp,
  })
}

/** The owner's view of a rep's card */
export type AdminCard = {
  enabled: boolean
  slug: string | null
  /** The line above the name; null shows the shop's own line, Persönliche Beratung */
  title: string | null
  region: string | null
  whatsapp: boolean
  /** The card's address on the shop; null without an address or a shop address in the plugin's options */
  url: string | null
  /** Whether anyone can open it: on, the rep active, an address */
  live: boolean
  reason: CardReason | null
}

/** The rep's card and whether it is public; a rep that doesn't exist is a 404. */
export const loadAdminCard = async (
  container: MedusaContainer,
  repId: string
): Promise<AdminCard> => {
  const service: SalesCommissionModuleService = container.resolve(
    SALES_COMMISSION_MODULE
  )
  const rep = await service.retrieveSalesRep(repId)
  const { live, reason } = cardStatus(rep)

  return {
    enabled: rep.card_enabled,
    slug: rep.card_slug,
    title: rep.card_title,
    region: rep.card_region,
    whatsapp: rep.card_whatsapp,
    url: cardUrl(service.getOptions().storefront_url, rep.card_slug),
    live,
    reason,
  }
}
