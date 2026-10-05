import { referralError } from "../referral"

// "A referred B" is stored as { referrer: A, referred: B }
const link = (referrer: string, referred: string) => ({
  referrer_sales_rep_id: referrer,
  referred_sales_rep_id: referred,
})

describe("referralError", () => {
  it("rejects a rep referring themselves", () => {
    expect(
      referralError({ referrerId: "A", referredId: "A", openReferrals: [] })
    ).toBe("self")
  })

  it("accepts a first referral", () => {
    expect(
      referralError({ referrerId: "A", referredId: "B", openReferrals: [] })
    ).toBeNull()
  })

  it("rejects a direct loop", () => {
    expect(
      referralError({
        referrerId: "B",
        referredId: "A",
        openReferrals: [link("A", "B")],
      })
    ).toBe("cycle")
  })

  it("rejects a longer loop", () => {
    expect(
      referralError({
        referrerId: "C",
        referredId: "A",
        openReferrals: [link("A", "B"), link("B", "C")],
      })
    ).toBe("cycle")
  })

  it("allows a chain, since Level 2 only pays one level up", () => {
    expect(
      referralError({
        referrerId: "B",
        referredId: "C",
        openReferrals: [link("A", "B")],
      })
    ).toBeNull()
  })

  it("ignores the referred rep's current referral, which is being replaced", () => {
    expect(
      referralError({
        referrerId: "C",
        referredId: "B",
        openReferrals: [link("A", "B")],
      })
    ).toBeNull()
  })

  it("still finds a loop through the rest of the chain when replacing", () => {
    expect(
      referralError({
        referrerId: "C",
        referredId: "B",
        openReferrals: [link("A", "B"), link("B", "C")],
      })
    ).toBe("cycle")
  })
})
