import {
  currencyDecimals,
  hasValidPrecision,
  isCurrencyCode,
  percentOf,
  roundMoney,
} from "../money"

describe("currencyDecimals", () => {
  it.each([
    ["eur", 2],
    ["EUR", 2],
    ["huf", 0],
    ["HUF", 0],
  ])("%s has %i decimals", (currency, decimals) => {
    expect(currencyDecimals(currency)).toBe(decimals)
  })
})

describe("roundMoney", () => {
  it.each([
    // 12.345 * 100 is 1234.4999… in floating point; exact decimal math must give 12.35
    [12.345, "eur", 12.35],
    ["19.995", "eur", 20],
    [-12.345, "eur", -12.35],
    [1234.5, "huf", 1235],
    [-1234.5, "huf", -1235],
    [1234.49, "HUF", 1234],
  ])("rounds %p %s to %p", (value, currency, expected) => {
    expect(roundMoney(value, currency)).toBe(expected)
  })
})

describe("percentOf", () => {
  it.each([
    [10000, 15, "eur", 1500],
    [180, 10, "eur", 18],
    // 333.33 * 7.5% = 24.99975
    [333.33, 7.5, "eur", 25],
    // 12345 * 12.5% = 1543.125
    [12345, 12.5, "huf", 1543],
    [-180, 10, "eur", -18],
  ])("%p at %p%% in %s is %p", (base, rate, currency, expected) => {
    expect(percentOf(base, rate, currency)).toBe(expected)
  })
})

describe("isCurrencyCode", () => {
  it.each(["eur", "EUR", "huf", "Usd"])("accepts %s", (code) => {
    expect(isCurrencyCode(code)).toBe(true)
  })

  it.each(["xyz", "eu", "euro", "12a", "€€€", ""])("rejects %p", (code) => {
    expect(isCurrencyCode(code)).toBe(false)
  })
})

describe("hasValidPrecision", () => {
  it.each([
    [10, "eur", true],
    [10.5, "eur", true],
    [-10.55, "eur", true],
    [10.005, "eur", false],
    [0.001, "eur", false],
    [1000, "huf", true],
    [100.5, "huf", false],
    ["25.10", "eur", true],
  ])("%p %s: %p", (amount, currency, expected) => {
    expect(hasValidPrecision(amount, currency)).toBe(expected)
  })
})
