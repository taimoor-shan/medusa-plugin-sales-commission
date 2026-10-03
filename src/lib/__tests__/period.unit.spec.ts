import { isPeriod, toLocalDate, toPeriod } from "../period"

const TZ = "Europe/Budapest"

describe("toPeriod", () => {
  it.each([
    // After DST ends (25 Oct 2026) Budapest is UTC+1
    ["2026-10-31T22:30:00Z", "2026-10"],
    ["2026-10-31T23:30:00Z", "2026-11"],
    // During summer time Budapest is UTC+2
    ["2026-09-30T21:30:00Z", "2026-09"],
    ["2026-09-30T22:30:00Z", "2026-10"],
    ["2026-12-31T23:30:00Z", "2027-01"],
  ])("puts %s in %s", (instant, period) => {
    expect(toPeriod(new Date(instant), TZ)).toBe(period)
  })

  it("accepts ISO strings", () => {
    expect(toPeriod("2026-09-30T22:30:00Z", TZ)).toBe("2026-10")
  })
})

describe("isPeriod", () => {
  it.each([
    ["2026-10", true],
    ["2026-01", true],
    ["2026-13", false],
    ["2026-00", false],
    ["2026-1", false],
    ["26-10", false],
    ["2026-10-01", false],
  ])("%s → %p", (value, expected) => {
    expect(isPeriod(value)).toBe(expected)
  })
})

describe("toLocalDate", () => {
  it.each([
    ["2026-10-31T22:30:00Z", "2026-10-31"],
    ["2026-10-31T23:30:00Z", "2026-11-01"],
    ["2026-07-14T22:30:00Z", "2026-07-15"],
  ])("puts %s on %s", (instant, day) => {
    expect(toLocalDate(new Date(instant), TZ)).toBe(day)
  })
})
