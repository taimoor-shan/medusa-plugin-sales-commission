/**
 * Events emitted as people join the sales team. The shop's own subscribers
 * turn them into emails; each carries everything its email needs, and the
 * ones with a `token` carry a secret link token, so they must not be logged.
 */
export const SalesCommissionEvents = {
  /** An invite was sent, or sent again: email the candidate their link */
  INVITE_SENT: "sales-commission.invite.sent",
  /** A candidate applied: tell the owner there is something to review */
  APPLICATION_RECEIVED: "sales-commission.application.received",
  /** The owner approved: welcome the new rep and tell the recruiter */
  APPLICATION_APPROVED: "sales-commission.application.approved",
  /** The owner declined: tell the candidate and the recruiter */
  APPLICATION_DECLINED: "sales-commission.application.declined",
  /** A new client followed a rep's client link and was linked: tell the rep and the owner */
  CLIENT_JOINED: "sales-commission.client.joined",
  /** A new client followed a rep's link and was not linked, though they should have been: tell the owner */
  CLIENT_NOT_LINKED: "sales-commission.client.not_linked",
} as const

/** Language of the emails, as the storefront names it ("en", "de-AT", "hu-HU"); null for the default */
type Locale = string | null

export type InviteSentEvent = {
  invite_id: string
  email: string
  name: string
  /** The secret in the candidate's link */
  token: string
  expires_at: string
  recruiter_name: string
  locale: Locale
}

export type ApplicationReceivedEvent = {
  invite_id: string
  applicant_name: string
  email: string
  phone: string | null
  company: string | null
  requested_currency_code: string | null
  recruiter_name: string
  locale: Locale
}

export type ApplicationApprovedEvent = {
  invite_id: string
  sales_rep_id: string
  name: string
  email: string
  /** A password-setting link token for the new rep, good for a week */
  token: string
  recruiter: { name: string; email: string }
  level2_rate: number
  /** When Level 2 stops, or null when it runs until the owner ends it */
  level2_until: string | null
  locale: Locale
}

export type ApplicationDeclinedEvent = {
  invite_id: string
  name: string
  email: string
  recruiter: { name: string; email: string }
  locale: Locale
}

export type ClientJoinedEvent = {
  claim_id: string
  customer_id: string
  client_name: string
  client_email: string
  sales_rep_id: string
  rep_name: string
  rep_email: string
  /** Percent the client is credited at */
  rate: number
  /** The rep's language, as their portal last showed it */
  locale: Locale
}

export type ClientNotLinkedEvent = {
  claim_id: string
  customer_id: string
  client_name: string
  client_email: string
  sales_rep_id: string
  rep_name: string
  /** Why: the rep has no rate, is inactive, or it is the rep's own account */
  outcome: "no_rate" | "rep_inactive" | "own_account"
}
