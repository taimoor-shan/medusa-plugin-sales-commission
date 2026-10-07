import { approvalError, latestApproved, monthsToApprove } from "../approval"
import { nextPeriod, periodsBetween, previousPeriod } from "../period"

describe("month arithmetic", () => {
  it("steps across a year end both ways", () => {
    expect([nextPeriod("2026-12"), nextPeriod("2026-03")]).toEqual(["2027-01", "2026-04"])
    expect([previousPeriod("2027-01"), previousPeriod("2026-04")]).toEqual(["2026-12", "2026-03"])
  })

  it("lists the months between two, both included", () => {
    expect(periodsBetween("2026-11", "2027-02")).toEqual([
      "2026-11", "2026-12", "2027-01", "2027-02",
    ])
    expect(periodsBetween("2026-05", "2026-05")).toEqual(["2026-05"])
    expect(periodsBetween("2026-06", "2026-05")).toEqual([])
  })
})

describe("latestApproved", () => {
  it("is the newest approved month, or null", () => {
    expect(latestApproved(["2026-08", "2026-10", "2026-09"])).toBe("2026-10")
    expect(latestApproved([])).toBeNull()
  })
})

describe("approvalError", () => {
  const base = { approvedThrough: "2026-08", currentPeriod: "2026-10" }

  it("allows a finished month after the last approved one", () => {
    expect(approvalError({ ...base, through: "2026-09" })).toBeNull()
  })

  it("refuses the current month and any later one", () => {
    expect(approvalError({ ...base, through: "2026-10" })).toBe("not_ended")
    expect(approvalError({ ...base, through: "2026-11" })).toBe("not_ended")
  })

  it("refuses a month that is already approved", () => {
    expect(approvalError({ ...base, through: "2026-08" })).toBe("already_approved")
    expect(approvalError({ ...base, through: "2026-07" })).toBe("already_approved")
  })

  it("allows the first approval", () => {
    expect(
      approvalError({ through: "2026-09", approvedThrough: null, currentPeriod: "2026-10" })
    ).toBeNull()
  })
})

describe("monthsToApprove", () => {
  it("covers the months after the last approved one", () => {
    expect(
      monthsToApprove({ through: "2026-10", approvedThrough: "2026-08", firstActivity: "2026-01" })
    ).toEqual(["2026-09", "2026-10"])
  })

  it("starts at the first month with activity for the first approval", () => {
    expect(
      monthsToApprove({ through: "2026-10", approvedThrough: null, firstActivity: "2026-08" })
    ).toEqual(["2026-08", "2026-09", "2026-10"])
  })

  it("covers just the one month when there has been no activity", () => {
    expect(
      monthsToApprove({ through: "2026-10", approvedThrough: null, firstActivity: null })
    ).toEqual(["2026-10"])
  })
})
