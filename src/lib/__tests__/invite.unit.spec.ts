import {
  hashInviteToken,
  inviteExpiry,
  inviteState,
  isInviteToken,
  monthsFrom,
  newInviteToken,
} from "../invite"

const TZ = "Europe/Budapest"

describe("newInviteToken", () => {
  it("is 256 random bits that are safe in a URL", () => {
    const { token } = newInviteToken()

    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(isInviteToken(token)).toBe(true)
  })

  it("returns the hash to store, which is not the token", () => {
    const { token, hash } = newInviteToken()

    expect(hash).toBe(hashInviteToken(token))
    expect(hash).toMatch(/^[0-9a-f]{64}$/)
    expect(hash).not.toContain(token)
  })

  it("never repeats", () => {
    const tokens = new Set(Array.from({ length: 50 }, () => newInviteToken().token))

    expect(tokens.size).toBe(50)
  })
})

describe("isInviteToken", () => {
  it("rejects anything that isn't the shape of a token", () => {
    expect(isInviteToken("")).toBe(false)
    expect(isInviteToken("short")).toBe(false)
    expect(isInviteToken("a".repeat(44))).toBe(false)
    expect(isInviteToken(`${"a".repeat(42)}!`)).toBe(false)
    expect(isInviteToken(`${"a".repeat(42)} `)).toBe(false)
    expect(isInviteToken("../".repeat(15))).toBe(false)
  })
})

describe("inviteState", () => {
  const now = new Date("2026-10-07T10:00:00Z")

  it("is invited while the link works and expired once it has run out", () => {
    const future = new Date("2026-10-07T10:00:01Z")
    const exactly = new Date("2026-10-07T10:00:00Z")

    expect(inviteState({ status: "invited", expires_at: future }, now)).toBe("invited")
    expect(inviteState({ status: "invited", expires_at: exactly }, now)).toBe("expired")
  })

  it("only an invite nobody has answered can expire", () => {
    const past = new Date("2026-01-01T00:00:00Z")

    for (const status of ["applied", "approved", "declined", "canceled"] as const) {
      expect(inviteState({ status, expires_at: past }, now)).toBe(status)
    }
  })
})

describe("inviteExpiry", () => {
  it("is a number of days after the start", () => {
    expect(inviteExpiry(new Date("2026-10-07T10:00:00Z"), 14).toISOString()).toBe(
      "2026-10-21T10:00:00.000Z"
    )
  })
})

describe("monthsFrom", () => {
  const iso = (date: Date) => date.toISOString()

  it("is the start of the same day, some months on, in the shop's time zone", () => {
    // 7 Oct 2028 is summer time (UTC+2): midnight is 22:00 UTC the day before
    expect(iso(monthsFrom(new Date("2026-10-07T10:00:00Z"), 24, TZ))).toBe(
      "2028-10-06T22:00:00.000Z"
    )
  })

  it("is the start of today for no months", () => {
    expect(iso(monthsFrom(new Date("2026-10-07T10:00:00Z"), 0, TZ))).toBe(
      "2026-10-06T22:00:00.000Z"
    )
  })

  it("uses the day it is in Budapest, not in UTC", () => {
    // 23:30 UTC on 31 Oct is already 1 Nov in Budapest
    expect(iso(monthsFrom(new Date("2026-10-31T23:30:00Z"), 1, TZ))).toBe(
      "2026-11-30T23:00:00.000Z"
    )
  })

  it("lands on the last day of a shorter month", () => {
    // 31 Jan plus one month is 28 Feb 2026, winter time (UTC+1)
    expect(iso(monthsFrom(new Date("2026-01-31T12:00:00Z"), 1, TZ))).toBe(
      "2026-02-27T23:00:00.000Z"
    )
    // and 29 Feb in a leap year
    expect(iso(monthsFrom(new Date("2027-12-31T12:00:00Z"), 2, TZ))).toBe(
      "2028-02-28T23:00:00.000Z"
    )
  })

  it("crosses the year", () => {
    expect(iso(monthsFrom(new Date("2026-11-15T12:00:00Z"), 3, TZ))).toBe(
      "2027-02-14T23:00:00.000Z"
    )
    expect(iso(monthsFrom(new Date("2026-12-15T12:00:00Z"), 12, TZ))).toBe(
      "2027-12-14T23:00:00.000Z"
    )
  })
})
