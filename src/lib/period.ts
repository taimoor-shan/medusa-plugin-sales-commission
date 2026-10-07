const PERIOD_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/

/** The calendar month ("YYYY-MM") that `date` falls in, in `timeZone`. */
export const toPeriod = (date: Date | string, timeZone: string): string => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date(date))

  const year = parts.find((part) => part.type === "year")!.value
  const month = parts.find((part) => part.type === "month")!.value

  return `${year}-${month}`
}

export const isPeriod = (value: string): boolean => PERIOD_PATTERN.test(value)

/** The month after `period` ("2026-12" gives "2027-01"). */
export const nextPeriod = (period: string): string => {
  const [year, month] = period.split("-").map(Number)

  return month === 12
    ? `${year + 1}-01`
    : `${year}-${String(month + 1).padStart(2, "0")}`
}

/** The month before `period` ("2027-01" gives "2026-12"). */
export const previousPeriod = (period: string): string => {
  const [year, month] = period.split("-").map(Number)

  return month === 1
    ? `${year - 1}-12`
    : `${year}-${String(month - 1).padStart(2, "0")}`
}

/** Every month from `from` to `to`, both included; empty when `to` is earlier. */
export const periodsBetween = (from: string, to: string): string[] => {
  const periods: string[] = []
  for (let period = from; period <= to; period = nextPeriod(period)) {
    periods.push(period)
  }

  return periods
}

/** The calendar day ("YYYY-MM-DD") that `date` falls on, in `timeZone`. */
export const toLocalDate = (date: Date | string, timeZone: string): string =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(date))

/** How far `timeZone`'s wall clock is ahead of UTC at `instant`, in ms. */
const offsetMs = (instant: Date, timeZone: string): number => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant)
  const part = (type: string) =>
    Number(parts.find((p) => p.type === type)!.value)

  const wallAsUtc = Date.UTC(
    part("year"),
    part("month") - 1,
    part("day"),
    part("hour"),
    part("minute"),
    part("second")
  )

  return wallAsUtc - Math.floor(instant.getTime() / 1000) * 1000
}

/**
 * The instant the calendar day containing `date` begins in `timeZone`.
 * Assignments and referrals take effect from here, so an order placed earlier
 * on the day they are set still counts.
 */
export const startOfLocalDay = (date: Date | string, timeZone: string): Date => {
  const [year, month, day] = toLocalDate(date, timeZone).split("-").map(Number)
  const midnightAsUtc = Date.UTC(year, month - 1, day)

  // The offset can differ at the guess and at the result around a DST change
  const guess = new Date(midnightAsUtc - offsetMs(new Date(midnightAsUtc), timeZone))
  return new Date(midnightAsUtc - offsetMs(guess, timeZone))
}
