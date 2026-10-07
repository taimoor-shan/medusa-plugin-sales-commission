/**
 * Codes sent with the errors of the invite and application flow, so the
 * storefront can show each one in the visitor's language instead of the
 * English message. The message stays readable for anyone calling the API.
 */
export const RECRUITING_ERRORS = {
  /** The rep inviting has no portal access, or is inactive */
  RECRUITER_NOT_ALLOWED: "recruiter_not_allowed",
  INVITE_SELF: "invite_self",
  INVITE_ALREADY_REP: "invite_already_rep",
  /** The same rep invited this email already */
  INVITE_DUPLICATE_OWN: "invite_duplicate_own",
  /** Someone else's invite for this email is open */
  INVITE_DUPLICATE_OTHER: "invite_duplicate_other",
  INVITE_APPLIED: "invite_applied",
  INVITE_LIMIT: "invite_limit",
  INVITE_COOLDOWN: "invite_cooldown",
  /** Only an invite nobody has answered can be sent again or withdrawn */
  INVITE_NOT_PENDING: "invite_not_pending",
  /** The link isn't one we issued, or was withdrawn */
  LINK_INVALID: "link_invalid",
  LINK_EXPIRED: "link_expired",
  LINK_USED: "link_used",
  TERMS_REQUIRED: "terms_required",
  /** The candidate already has a sales account: sign in instead */
  ALREADY_REP: "already_rep",
} as const

export type RecruitingErrorCode =
  (typeof RECRUITING_ERRORS)[keyof typeof RECRUITING_ERRORS]
