/**
 * The standard rate for new clients, as it is typed into a form: empty means
 * "none yet" (the rep's link stays off), anything else must be 0 to 100.
 */
export const parseClientRate = (text: string): number | null =>
  text.trim() === "" ? null : Number(text)

export const clientRateError = (text: string): string | null => {
  const rate = parseClientRate(text)

  return rate === null || (Number.isFinite(rate) && rate >= 0 && rate <= 100)
    ? null
    : "Enter a percentage from 0 to 100, or leave it empty"
}
