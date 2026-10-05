import { isFullyRefunded } from "../refund"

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
