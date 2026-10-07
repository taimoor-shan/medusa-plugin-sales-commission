import {
  convertAmount,
  crossRate,
  daysBetween,
  parseEcbRates,
  rateInForce,
} from "../fx"

const ecbFile = `<?xml version="1.0" encoding="UTF-8"?>
<gesmes:Envelope xmlns:gesmes="http://www.gesmes.org/xml/2002-08-01" xmlns="http://www.ecb.int/vocabulary/2002-08-01/eurofxref">
  <gesmes:subject>Reference rates</gesmes:subject>
  <Cube>
    <Cube time='2026-10-06'>
      <Cube currency='USD' rate='1.1646'/>
      <Cube currency='HUF' rate='396.45'/>
      <Cube currency='JPY' rate='171.2'/>
    </Cube>
    <Cube time='2026-10-05'>
      <Cube currency='USD' rate='1.1631'/>
      <Cube currency='HUF' rate='397.1'/>
    </Cube>
    <Cube time='2026-10-02'>
      <Cube currency='USD' rate='1.16'/>
    </Cube>
  </Cube>
</gesmes:Envelope>`

describe("parseEcbRates", () => {
  it("reads the forint rate of every day in the file", () => {
    expect(parseEcbRates(ecbFile)).toEqual([
      { rate_date: "2026-10-06", rate: 396.45 },
      { rate_date: "2026-10-05", rate: 397.1 },
    ])
  })

  it("skips days that don't list the currency", () => {
    expect(parseEcbRates(ecbFile).map((r) => r.rate_date)).not.toContain("2026-10-02")
  })

  it("reads another currency on request", () => {
    expect(parseEcbRates(ecbFile, "USD")[0]).toEqual({ rate_date: "2026-10-06", rate: 1.1646 })
  })

  it("returns nothing for text that is not a rate file", () => {
    expect(parseEcbRates("<html>Service unavailable</html>")).toEqual([])
    expect(parseEcbRates("")).toEqual([])
  })
})

describe("rateInForce", () => {
  const rates = [
    { rate_date: "2026-10-02", rate: 395 },
    { rate_date: "2026-10-05", rate: 397.1 },
    { rate_date: "2026-10-06", rate: 396.45 },
  ]

  it("uses the rate of the day when there is one", () => {
    expect(rateInForce(rates, "2026-10-05")?.rate).toBe(397.1)
  })

  it("uses the last published rate on a day without one", () => {
    expect(rateInForce(rates, "2026-10-04")?.rate).toBe(395)
    expect(rateInForce(rates, "2026-10-09")?.rate).toBe(396.45)
  })

  it("never uses a rate from a later day", () => {
    expect(rateInForce(rates, "2026-10-01")).toBeUndefined()
  })

  it("does not trust a rate that is too old", () => {
    expect(rateInForce(rates, "2026-10-12")).toBeUndefined()
    expect(rateInForce(rates, "2026-10-12", 7)?.rate).toBe(396.45)
  })
})

describe("daysBetween", () => {
  it("counts calendar days across month ends", () => {
    expect(daysBetween("2026-09-29", "2026-10-02")).toBe(3)
    expect(daysBetween("2026-10-02", "2026-10-02")).toBe(0)
  })
})

describe("crossRate and convertAmount", () => {
  it("converts euro to forint at the published rate", () => {
    const rate = crossRate({ from: "eur", to: "huf", eurRate: 396.45 })

    expect(rate).toBe(396.45)
    expect(convertAmount({ amount: 100, rate, to: "huf" })).toBe(39645)
  })

  it("converts forint to euro with the inverse and rounds to cents", () => {
    const rate = crossRate({ from: "huf", to: "eur", eurRate: 396.45 })

    expect(convertAmount({ amount: 39645, rate, to: "eur" })).toBe(100)
    expect(convertAmount({ amount: 5000, rate, to: "eur" })).toBe(12.61)
  })

  it("rounds forint to whole forints", () => {
    expect(convertAmount({ amount: 12.34, rate: 396.45, to: "huf" })).toBe(4892)
  })

  it("is 1 for the same currency", () => {
    expect(crossRate({ from: "eur", to: "EUR", eurRate: 396.45 })).toBe(1)
  })

  it("refuses a currency pair it has no rate for", () => {
    expect(() => crossRate({ from: "eur", to: "usd", eurRate: 1.16 })).toThrow(/no exchange rate/i)
  })
})
