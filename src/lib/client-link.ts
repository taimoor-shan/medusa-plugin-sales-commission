import { randomInt } from "crypto"

/**
 * Client links: how a rep brings a client in.
 *
 * Every rep has a personal code. A link with it (`https://shop/?ref=K7M2QX9P`,
 * or the same on any page: a product, the sign-up page) is remembered by the
 * storefront. When a NEW client creates an account after following it, the
 * client is linked to the rep at the rep's standard rate, from that day. This
 * is not about existing customers: only the owner assigns those.
 */

/** No I, L, O, 0 or 1: a code read out loud or typed from a card isn't mistaken */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"

export const CLIENT_LINK_CODE_LENGTH = 8

export const newClientLinkCode = (): string =>
  Array.from(
    { length: CLIENT_LINK_CODE_LENGTH },
    () => ALPHABET[randomInt(ALPHABET.length)]
  ).join("")

/**
 * The code in what a visitor sent: trimmed, upper case, without the spaces or
 * hyphens a code gets when it is read out or split for display. Null when it
 * isn't shaped like a code at all, so junk never reaches a lookup or a cookie.
 */
export const normalizeClientLinkCode = (value: unknown): string | null => {
  if (typeof value !== "string") {
    return null
  }
  const code = value.trim().toUpperCase().replace(/[\s-]/g, "")

  return /^[A-Z0-9]{6,12}$/.test(code) ? code : null
}

/** The link a rep shares: the storefront's address with their code. */
export const clientLinkUrl = (
  storefrontUrl: string | null | undefined,
  code: string
): string | null =>
  storefrontUrl ? `${storefrontUrl.replace(/\/+$/, "")}/?ref=${code}` : null

/** What became of a client who followed a link. */
export type ClientLinkOutcome =
  /** Linked to the rep: orders they place earn the rep commission */
  | "credited"
  /** No rep has this code (mistyped, or the owner made a new one) */
  | "unknown_code"
  | "rep_inactive"
  /** The rep has no standard rate yet, so there is nothing to credit at */
  | "no_rate"
  /** The email is the rep's own */
  | "own_account"
  /** The person already bought here, or already has a rep */
  | "existing_client"

export const CLIENT_LINK_OUTCOMES: ClientLinkOutcome[] = [
  "credited",
  "unknown_code",
  "rep_inactive",
  "no_rate",
  "own_account",
  "existing_client",
]

export type ClientLinkFacts = {
  /** The rep behind the code, or null when none has it */
  rep: {
    email: string
    is_active: boolean
    /** Percent, or null while the owner hasn't set one */
    default_client_rate: number | null
  } | null
  customerEmail: string
  /** The customer, or anyone with the same email, has ordered or has a rep already */
  existingClient: boolean
}

const sameEmail = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase()

/**
 * Whether a client who followed a link is linked to the rep. First match
 * wins, in the order the owner would worry about them: a link that leads
 * nowhere, a rep who can't take clients, the rep's own account, someone who is
 * a client already (never taken from the rep they have), and last a rep with
 * no rate to credit them at, which the owner is told about.
 */
export const decideClientLink = (
  facts: ClientLinkFacts
): { outcome: ClientLinkOutcome; rate: number | null } => {
  const { rep } = facts

  if (!rep) {
    return { outcome: "unknown_code", rate: null }
  }
  if (!rep.is_active) {
    return { outcome: "rep_inactive", rate: null }
  }
  if (sameEmail(facts.customerEmail, rep.email)) {
    return { outcome: "own_account", rate: null }
  }
  if (facts.existingClient) {
    return { outcome: "existing_client", rate: null }
  }
  if (rep.default_client_rate === null || rep.default_client_rate === undefined) {
    return { outcome: "no_rate", rate: null }
  }

  return { outcome: "credited", rate: rep.default_client_rate }
}

/** Outcomes the owner should hear about: someone meant to be linked wasn't. */
export const needsOwnerAttention = (outcome: ClientLinkOutcome) =>
  outcome === "no_rate" ||
  outcome === "rep_inactive" ||
  outcome === "own_account"

/** How far a client who came through a link has got. */
export type ReferredClientStatus = "registered" | "ordered" | "paid"

export const referredClientStatus = ({
  orders,
  commissionEntries,
}: {
  /** Orders placed since the client joined, canceled ones left out */
  orders: number
  /** Commission recorded for the rep on this client's paid orders */
  commissionEntries: number
}): ReferredClientStatus =>
  commissionEntries > 0 ? "paid" : orders > 0 ? "ordered" : "registered"
