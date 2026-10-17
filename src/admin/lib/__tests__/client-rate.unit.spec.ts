import { clientRateError, parseClientRate } from "../client-rate"

describe("parseClientRate", () => {
  it("reads empty as none, so the rep's link stays off", () => {
    expect(parseClientRate("")).toBeNull()
    expect(parseClientRate("   ")).toBeNull()
  })

  it("reads a number", () => {
    expect(parseClientRate("10")).toBe(10)
    expect(parseClientRate("7.5")).toBe(7.5)
    expect(parseClientRate("0")).toBe(0)
  })
})

describe("clientRateError", () => {
  it("accepts none and every percentage from 0 to 100", () => {
    expect(clientRateError("")).toBeNull()
    expect(clientRateError("0")).toBeNull()
    expect(clientRateError("12.5")).toBeNull()
    expect(clientRateError("100")).toBeNull()
  })

  it("refuses anything else", () => {
    expect(clientRateError("-1")).not.toBeNull()
    expect(clientRateError("100.01")).not.toBeNull()
    expect(clientRateError("ten")).not.toBeNull()
    expect(clientRateError("1e999")).not.toBeNull()
  })
})
