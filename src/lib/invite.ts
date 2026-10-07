import { createHash, randomBytes } from "crypto"
import { startOfLocalDay, toLocalDate } from "./period"

export type InviteStatus =
  | "invited"
  | "applied"
  | "approved"
  | "declined"
  | "canceled"

/** An invite whose link has run out reads as "expired" until it is resent. */
export type InviteState = InviteStatus | "expired"

const DAY_MS = 86_400_000
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/

/** What is stored for a token: only the hash, never the token. */
export const hashInviteToken = (token: string): string =>
  createHash("sha256").update(token).digest("hex")

/** A new invite link token (256 random bits) and the hash to store for it. */
export const newInviteToken = (): { token: string; hash: string } => {
  const token = randomBytes(32).toString("base64url")

  return { token, hash: hashInviteToken(token) }
}

/** Whether `value` has the shape of a token, so junk never reaches the database. */
export const isInviteToken = (value: string): boolean =>
  TOKEN_PATTERN.test(value)

export const inviteState = (
  invite: { status: InviteStatus; expires_at: Date | string },
  now: Date
): InviteState =>
  invite.status === "invited" &&
  new Date(invite.expires_at).getTime() <= now.getTime()
    ? "expired"
    : invite.status

export const inviteExpiry = (from: Date, days: number): Date =>
  new Date(from.getTime() + days * DAY_MS)

/**
 * The start of the day `months` calendar months after the day `from` falls on,
 * in `timezone` (31 Jan plus one month is the last day of February). Level 2
 * terms of "24 months from approval" end here.
 */
export const monthsFrom = (
  from: Date,
  months: number,
  timezone: string
): Date => {
  const [year, month, day] = toLocalDate(from, timezone).split("-").map(Number)
  const total = month - 1 + months
  const targetYear = year + Math.floor(total / 12)
  const targetMonth = ((total % 12) + 12) % 12
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate()

  // Noon keeps the calendar day the same in every time zone within 12 hours of UTC
  return startOfLocalDay(
    new Date(Date.UTC(targetYear, targetMonth, Math.min(day, lastDay), 12)),
    timezone
  )
}
