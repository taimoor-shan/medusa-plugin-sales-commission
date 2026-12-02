export type SalesRep = {
  id: string
  name: string
  email: string
  phone: string | null
  notes: string | null
  is_active: boolean
  /** The currency the rep is paid in; null pays each currency as it was earned */
  payout_currency_code: string | null
  /** The code in the rep's client link; null until one is made */
  client_link_code?: string | null
  /** Percent a client who joins through the rep's link is credited at; null keeps the link off */
  default_client_rate?: number | null
  created_at: string
}

export type RepSummary = Pick<SalesRep, "id" | "name" | "email" | "is_active">

export type Referral = {
  id: string
  referrer_sales_rep_id: string
  referred_sales_rep_id: string
  level2_rate: number
  starts_at: string
  ends_at: string | null
  /** Level 2 stops here without anyone ending it; null runs until it is ended */
  expires_at: string | null
  referrer?: RepSummary
  referred?: RepSummary
}

export type PortalState = { status: "none" | "active" }

export type PortalGrant = {
  portal: PortalState
  login_url: string | null
  forgot_password_url: string | null
}

/** Whether a rep can be deleted, and what is in the way when not */
export type RepDeletionCheck = {
  can_delete: boolean
  blockers: { code: string; count: number; message: string }[]
}

export type SalesRepDetail = {
  sales_rep: SalesRep
  portal: PortalState
  referral: Referral | null
  referred_reps: Referral[]
}

export type Assignment = {
  id: string
  customer_id: string
  commission_rate: number
  starts_at: string
  ends_at: string | null
  /** The owner made it, or the client followed the rep's client link */
  source?: "admin" | "link"
  sales_rep?: RepSummary
  customer?: {
    id: string
    email: string
    company_name: string | null
    first_name: string | null
    last_name: string | null
  }
}

export type Contract = {
  id: string
  file_name: string
  mime_type: string
  size_bytes: number
  created_at: string
}

export type PaymentStatus = "paid" | "partial" | "unpaid" | "overpaid" | "none"

export type LineStatus = "earned" | "payable" | "reversed" | "adjustment" | "paid"

export type StatementLine = {
  kind: "direct" | "level2" | "reversal" | "adjustment" | "payout"
  entry_type: "direct" | "level2" | null
  source_id: string
  date: string
  currency_code: string
  period: string
  order_id: string | null
  order_display_id: number | null
  client_name: string | null
  base_amount: number | null
  rate: number | null
  amount: number
  /** What the order was in before conversion to the payout currency */
  order_currency_code: string | null
  order_amount: number | null
  fx_rate: number | null
  /** What the rep is owed in this currency after the line */
  balance: number
  status: LineStatus
  note: string | null
}

export type CurrencySummary = {
  currency_code: string
  turnover: number
  level2_turnover: number
  direct: number
  level2: number
  adjustments: number
  /** What the month earned */
  total: number
  /** Payouts made in the month */
  paid: number
  /** What was owed at the start and at the end of the month */
  opening: number
  closing: number
  status: PaymentStatus
}

export type Statement = {
  period: string
  approved: boolean
  approved_through: string | null
  sales_rep: Pick<SalesRep, "id" | "name" | "email" | "payout_currency_code">
  lines: StatementLine[]
  totals: CurrencySummary[]
}

export type CurrencyBalance = {
  currency_code: string
  earned: number
  paid: number
  balance: number
  approved_earned: number
  /** Earned after the last approved month, so not payable yet */
  open_earned: number
  /** What can be paid now */
  payable: number
  /** What was paid beyond approved earnings: an advance or a clawback */
  to_recover: number
}

export type RepBalance = {
  approved_through: string | null
  balances: CurrencyBalance[]
  paid_this_year: Record<string, number>
  /** What the rep's unpaid orders would earn if paid now */
  pending: { currency_code: string; amount: number; orders: number }[]
}

export type PeriodStatus = {
  approved_through: string | null
  approvals: { period: string; approved_at: string; approved_by: string | null }[]
  current_period: string
  closed_unapproved: string[]
}

export type PaymentRunRow = {
  sales_rep_id: string
  sales_rep_name: string
  sales_rep_email: string
  currency_code: string
  payable: number
  to_recover: number
  open_earned: number
  brought_forward: number
  below_minimum: boolean
}

export type PaymentRun = PeriodStatus & {
  minimums: Record<string, number>
  payout_day: number | null
  rows: PaymentRunRow[]
}

export type FxRates = {
  base_currency_code: string
  quote_currency_code: string
  auto_fetch: boolean
  rates: { rate_date: string; rate: number; source: string }[]
}

export type ReportRow = CurrencySummary & {
  sales_rep_id: string
  sales_rep_name: string
  sales_rep_email: string
}

export type ApplicationStatus = "invited" | "applied" | "approved" | "declined" | "canceled"

/** Someone a rep invited: an application once they have applied, until the owner decides. */
export type Application = {
  id: string
  status: ApplicationStatus
  /** An invite nobody has answered whose link has run out */
  expired: boolean
  name: string
  email: string
  phone: string | null
  company: string | null
  requested_currency_code: string | null
  /** The recruiter's note to the owner */
  note: string | null
  invited_at: string
  expires_at: string
  applied_at: string | null
  terms_accepted_at: string | null
  decided_at: string | null
  decision_reason: string | null
  sales_rep_id: string | null
  recruiter: { id: string; name: string } | null
}

export type ApplicationList = {
  applications: Application[]
  count: number
  limit: number
  offset: number
  counts: Record<ApplicationStatus, number>
}

export type ApplicationDetail = {
  application: Application
  /** Null when the recruiter was deleted since: only for an application that was decided long ago */
  recruiter: { id: string; name: string; email: string; is_active: boolean } | null
  /** What the approval form starts with; months null runs until the owner ends it */
  defaults: { level2_rate: number; level2_months: number | null }
  /** Why approving would fail, in words for the owner */
  blockers: string[]
}

export type ClientLinkOutcome =
  | "credited"
  | "unknown_code"
  | "rep_inactive"
  | "no_rate"
  | "own_account"
  | "existing_client"

/** A rep's client link as the owner sees it */
export type AdminClientLink = {
  code: string
  link: string | null
  /** Whether the link links clients right now */
  active: boolean
  reason: "no_rate" | "rep_inactive" | null
  rate: number | null
  claims: {
    id: string
    created_at: string
    outcome: ClientLinkOutcome
    client_name: string
    client_email: string
  }[]
}

/** Why a rep's business card is not public, in the order the owner would ask */
export type CardReason = "off" | "rep_inactive" | "no_address"

/** A rep's business card as the owner sees it */
export type AdminCard = {
  enabled: boolean
  /** The card's address: the page is `<shop>/team/<slug>` */
  slug: string | null
  /** The line above the name on the card, like `Sales Director`; null shows Persönliche Beratung */
  title: string | null
  /** The line under the name on the card, like `Sales Europe` */
  region: string | null
  whatsapp: boolean
  /** The page's address on the shop; null without an address, or while the shop's address isn't configured */
  url: string | null
  /** Whether anyone can open the card right now */
  live: boolean
  reason: CardReason | null
}
