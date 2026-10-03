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

/** The calendar day ("YYYY-MM-DD") that `date` falls on, in `timeZone`. */
export const toLocalDate = (date: Date | string, timeZone: string): string =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(date))
