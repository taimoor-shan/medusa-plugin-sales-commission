import { nextRunDate } from "../payout-day"

const run = (now: string, payoutDay: number) =>
  nextRunDate({ now: new Date(now), payoutDay, timezone: "Europe/Budapest" })

describe("nextRunDate", () => {
  it("is this month's payout day while it is still ahead, or today", () => {
    expect(run("2026-10-07T10:00:00Z", 15)).toBe("2026-10-15")
    expect(run("2026-10-15T10:00:00Z", 15)).toBe("2026-10-15")
  })

  it("moves to next month once the day has passed", () => {
    expect(run("2026-10-16T10:00:00Z", 15)).toBe("2026-11-15")
    expect(run("2026-12-20T10:00:00Z", 15)).toBe("2027-01-15")
  })

  it("follows the Budapest calendar day, not UTC", () => {
    // 23:30 UTC on the 15th is already the 16th in Budapest
    expect(run("2026-10-15T23:30:00Z", 15)).toBe("2026-11-15")
  })

  it("keeps the day within 1 to 28", () => {
    expect(run("2026-02-01T10:00:00Z", 31)).toBe("2026-02-28")
    expect(run("2026-02-01T10:00:00Z", 0)).toBe("2026-02-01")
  })
})
