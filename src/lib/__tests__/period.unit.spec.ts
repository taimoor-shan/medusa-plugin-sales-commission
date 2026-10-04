import { isPeriod, startOfLocalDay, toLocalDate, toPeriod } from "../period"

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

describe("startOfLocalDay", () => {
  it.each([
    // Summer time (UTC+2): local midnight is 22:00 UTC the evening before
    ["2026-10-03T14:00:00Z", "2026-10-02T22:00:00.000Z"],
    ["2026-10-02T22:30:00Z", "2026-10-02T22:00:00.000Z"],
    ["2026-10-02T21:59:59Z", "2026-10-01T22:00:00.000Z"],
    // 25 Oct 2026: clocks go back at 03:00, but midnight is still UTC+2
    ["2026-10-25T12:00:00Z", "2026-10-24T22:00:00.000Z"],
    // Winter time (UTC+1): local midnight is 23:00 UTC the evening before
    ["2026-10-26T10:00:00Z", "2026-10-25T23:00:00.000Z"],
    // 29 Mar 2026: clocks go forward at 02:00, midnight is still UTC+1
    ["2026-03-29T12:00:00Z", "2026-03-28T23:00:00.000Z"],
    ["2026-03-30T12:00:00Z", "2026-03-29T22:00:00.000Z"],
  ])("starts the day of %s at %s", (instant, expected) => {
    expect(startOfLocalDay(new Date(instant), TZ).toISOString()).toBe(expected)
  })

  it("is the same instant for every moment of one local day", () => {
    const first = startOfLocalDay(new Date("2026-10-02T22:00:00Z"), TZ)
    const last = startOfLocalDay(new Date("2026-10-03T21:59:59Z"), TZ)

    expect(first.toISOString()).toBe(last.toISOString())
  })
})
