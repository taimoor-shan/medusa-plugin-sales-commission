import { toLocalDate } from "./period"

/**
 * The next day the owner is expected to pay ("YYYY-MM-DD"): `payoutDay` of
 * this month if it hasn't passed, else of next month. Days are capped at 28
 * so every month has one.
 */
export const nextRunDate = ({
  now,
  payoutDay,
  timezone,
}: {
  now: Date
  payoutDay: number
  timezone: string
}): string => {
  const day = Math.min(Math.max(Math.trunc(payoutDay), 1), 28)
  const [year, month, today] = toLocalDate(now, timezone).split("-").map(Number)
  const [nextYear, nextMonth] =
    today <= day ? [year, month] : month === 12 ? [year + 1, 1] : [year, month + 1]

  return `${nextYear}-${String(nextMonth).padStart(2, "0")}-${String(day).padStart(2, "0")}`
}
