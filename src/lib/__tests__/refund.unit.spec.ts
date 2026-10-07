import { isFullyRefunded, refundedShare } from "../refund"

const payment = (captured: number[], refunded: number[]) => ({
  captures: captured.map((amount) => ({ amount })),
  refunds: refunded.map((amount) => ({ amount })),
})

describe("isFullyRefunded", () => {
  it.each([
    ["no payments", [], false],
    ["nothing captured yet", [payment([], [])], false],
    ["captured, not refunded", [payment([241.3], [])], false],
    ["partly refunded", [payment([241.3], [50])], false],
    ["refunded in full", [payment([241.3], [241.3])], true],
    ["refunded in several parts", [payment([241.3], [200, 41.3])], true],
    [
      "refunded in full across payments",
      [payment([100], [100]), payment([141.3], [141.3])],
      true,
    ],
    [
      "one of two payments refunded",
      [payment([100], [100]), payment([141.3], [])],
      false,
    ],
  ])("%s → %p", (_, payments, expected) => {
    expect(isFullyRefunded(payments)).toBe(expected)
  })
})

describe("refundedShare", () => {
  it.each([
    ["no payments", [], 0],
    ["nothing captured yet", [payment([], [])], 0],
    ["captured, not refunded", [payment([200], [])], 0],
    ["a quarter refunded", [payment([200], [50])], 0.25],
    ["refunded in several parts", [payment([200], [50, 50])], 0.5],
    ["refunded in full", [payment([200], [200])], 1],
    ["across payments", [payment([100], [100]), payment([100], [])], 0.5],
    ["refunded more than was captured", [payment([100], [150])], 1],
    ["captured in parts", [payment([100, 100], [50])], 0.25],
  ])("%s → %p", (_, payments, expected) => {
    expect(refundedShare(payments)).toBeCloseTo(expected, 10)
  })

  it("keeps the precision of an odd split", () => {
    expect(refundedShare([payment([241.3], [50])])).toBeCloseTo(50 / 241.3, 10)
  })
})
