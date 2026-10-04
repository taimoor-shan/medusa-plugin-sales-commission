export type SalesRep = {
  id: string
  name: string
  email: string
  phone: string | null
  notes: string | null
  is_active: boolean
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
  referrer?: RepSummary
  referred?: RepSummary
}

export type PortalState = { status: "none" | "active" }

export type PortalGrant = {
  portal: PortalState
  login_url: string | null
  forgot_password_url: string | null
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

export type PaymentStatus = "paid" | "partial" | "unpaid" | "none"

export type StatementLine = {
  kind: "direct" | "level2" | "reversal" | "adjustment" | "payout"
  entry_type: "direct" | "level2" | null
  source_id: string
  date: string
  currency_code: string
  order_id: string | null
  order_display_id: number | null
  client_name: string | null
  base_amount: number | null
  rate: number | null
  amount: number
  note: string | null
}

export type CurrencySummary = {
  currency_code: string
  turnover: number
  level2_turnover: number
  direct: number
  level2: number
  adjustments: number
  total: number
  paid: number
  status: PaymentStatus
}

export type Statement = {
  period: string
  sales_rep: Pick<SalesRep, "id" | "name" | "email">
  lines: StatementLine[]
  totals: CurrencySummary[]
}

export type ReportRow = CurrencySummary & {
  sales_rep_id: string
  sales_rep_name: string
  sales_rep_email: string
}
