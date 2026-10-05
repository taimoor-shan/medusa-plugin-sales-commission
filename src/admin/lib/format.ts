import { PaymentStatus } from "./types"

const TIME_ZONE = "Europe/Budapest"

// Same zero-decimal list as the backend's price formatting
const ZERO_DECIMAL_CURRENCIES = new Set([
  "HUF", "JPY", "KRW", "TWD", "VND",
  "CLP", "PYG", "UGX", "RWF", "UZS", "KES",
])

export const CURRENCIES = ["eur", "huf"]

export const formatMoney = (amount: number, currencyCode: string) => {
  const currency = currencyCode.toUpperCase()
  const decimals = ZERO_DECIMAL_CURRENCIES.has(currency) ? 0 : 2

  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount)
}

export const formatDate = (date: string | Date) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(date))

export const formatSize = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`

/** Today in Budapest, as YYYY-MM-DD for date inputs */
export const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())

/** The current month and the ones before it, newest first */
export const recentPeriods = (count = 24) => {
  const [year, month] = today().split("-").map(Number)

  return Array.from({ length: count }, (_, i) => {
    const date = new Date(Date.UTC(year, month - 1 - i, 1))
    return {
      value: date.toISOString().slice(0, 7),
      label: new Intl.DateTimeFormat("en-GB", {
        timeZone: "UTC",
        month: "long",
        year: "numeric",
      }).format(date),
    }
  })
}

export const currentPeriod = () => recentPeriods(1)[0].value

export const STATUS_BADGES: Record<
  PaymentStatus,
  { label: string; color: "green" | "orange" | "red" | "grey" }
> = {
  paid: { label: "Paid", color: "green" },
  partial: { label: "Partly paid", color: "orange" },
  unpaid: { label: "Unpaid", color: "red" },
  none: { label: "Nothing due", color: "grey" },
}

export const clientName = (customer?: {
  email: string
  company_name: string | null
  first_name: string | null
  last_name: string | null
}) =>
  customer?.company_name ||
  [customer?.first_name, customer?.last_name].filter(Boolean).join(" ") ||
  customer?.email ||
  "Unknown client"

export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong"
