import { payoutOutcome } from "../payout-outcome"

describe("payoutOutcome", () => {
  it("pays in full when the amount is what is payable", () => {
    expect(payoutOutcome({ amount: 1240, payable: 1240, decimals: 2 })).toEqual({
      kind: "full",
      difference: 0,
    })
  })

  it("is short, by how much, when less is paid", () => {
    expect(payoutOutcome({ amount: 800, payable: 1240, decimals: 2 })).toEqual({
      kind: "short",
      difference: 440,
    })
  })

  it("is over, by how much, when more is paid", () => {
    expect(payoutOutcome({ amount: 1500, payable: 1240, decimals: 2 })).toEqual({
      kind: "over",
      difference: 260,
    })
  })

  it("treats any payment as over when nothing is payable", () => {
    expect(payoutOutcome({ amount: 50, payable: 0, decimals: 2 })).toEqual({
      kind: "over",
      difference: 50,
    })
  })

  it("does not show a floating point artefact", () => {
    expect(payoutOutcome({ amount: 0.3, payable: 0.1 + 0.2, decimals: 2 }).kind).toBe("full")
    expect(payoutOutcome({ amount: 1.1, payable: 0.7, decimals: 2 }).difference).toBe(0.4)
  })

  it("rounds forint to whole units", () => {
    expect(payoutOutcome({ amount: 310000, payable: 310000, decimals: 0 }).kind).toBe("full")
  })

  it.each([0, -5, NaN])("rejects an amount of %p", (amount) => {
    expect(payoutOutcome({ amount, payable: 100, decimals: 2 }).kind).toBe("invalid")
  })
})
