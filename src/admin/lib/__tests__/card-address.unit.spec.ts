import { normalizeCardSlug } from "../../../lib/business-card"
import { cardAddressError, suggestCardAddress } from "../card-address"

describe("suggestCardAddress", () => {
  it.each([
    ["Pirmin Troger", "pirmin-troger"],
    ["Christoph Thomann", "christoph-thomann"],
    ["  Martin   Wolf ", "martin-wolf"],
    ["Anna-Maria Müller", "anna-maria-mueller"],
    ["Jörg Weiß", "joerg-weiss"],
    ["Zoë O'Brien", "zoe-obrien"],
    ["Zoë O’Brien", "zoe-obrien"],
    ["Dr. Ana Kovács", "dr-ana-kovacs"],
    ["Szűcs Ödön", "szucs-oedoen"],
    ["Søren Łukasz", "soren-lukasz"],
    ["Pirmin Troger 2", "pirmin-troger-2"],
  ])("makes %j into %j", (name, address) => {
    expect(suggestCardAddress(name)).toBe(address)
  })

  it.each(["", "   ", "李", "李 小龍", "---", "..."])(
    "has no suggestion for %j",
    (name) => {
      expect(suggestCardAddress(name)).toBe("")
    }
  )

  it("only ever suggests an address the server accepts as it is", () => {
    for (const name of [
      "Pirmin Troger",
      "Anna-Maria Müller",
      "Zoë O'Brien",
      "Dr. Ana Kovács",
      "Søren Łukasz",
    ]) {
      const suggestion = suggestCardAddress(name)

      expect(normalizeCardSlug(suggestion)).toBe(suggestion)
    }
  })
})

describe("cardAddressError", () => {
  it.each(["", "   ", "pirmin-troger", "Pirmin-Troger", " pirmin-troger ", "a1b"])(
    "has nothing to say about %j",
    (value) => {
      expect(cardAddressError(value)).toBeNull()
    }
  )

  it("says when an address is too short or too long", () => {
    expect(cardAddressError("ab")).toMatch(/at least 3/)
    expect(cardAddressError("a".repeat(61))).toMatch(/at most 60/)
  })

  it.each(["Pirmin Troger", "a--b", "-pirmin", "pirmin-", "pirmin.troger", "pirmin/troger", "pirmin_troger", "pïrmin"])(
    "says which characters are allowed when %j is typed",
    (value) => {
      expect(cardAddressError(value)).toMatch(/letters, numbers and single hyphens/)
    }
  )

  it("agrees with the server's rule on every address that is typed", () => {
    for (const value of [
      "pirmin-troger",
      "Pirmin-Troger",
      " pirmin-troger ",
      "a1b",
      "ab",
      "a".repeat(60),
      "a".repeat(61),
      "pirmin--troger",
      "-pirmin",
      "pirmin troger",
      "pirmin.troger",
      "pïrmin",
    ]) {
      expect([value, cardAddressError(value) === null]).toEqual([
        value,
        normalizeCardSlug(value) !== null,
      ])
    }
  })
})
