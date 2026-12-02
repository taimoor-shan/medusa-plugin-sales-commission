import {
  CARD_SLUG_MAX,
  CARD_SLUG_MIN,
  cardRegion,
  cardStatus,
  cardTitle,
  cardUrl,
  listedCard,
  normalizeCardPhone,
  normalizeCardSlug,
  publicCard,
} from "../business-card"

describe("normalizeCardSlug", () => {
  it("keeps the limits of the spec", () => {
    expect([CARD_SLUG_MIN, CARD_SLUG_MAX]).toEqual([3, 60])
  })

  it.each([
    ["pirmin-troger", "pirmin-troger"],
    ["Pirmin-Troger", "pirmin-troger"],
    [" pirmin-troger ", "pirmin-troger"],
    ["martin-wolf", "martin-wolf"],
    ["christoph-thomann", "christoph-thomann"],
    ["a1b", "a1b"],
    ["a".repeat(60), "a".repeat(60)],
  ])("reads %j as %j", (input, expected) => {
    expect(normalizeCardSlug(input)).toBe(expected)
  })

  it.each<unknown>([
    "ab",
    "a".repeat(61),
    "pirmin--troger",
    "-pirmin",
    "pirmin-",
    "pirmin troger",
    "pirmin.troger",
    "pirmin/troger",
    "pirmin_troger",
    "pïrmin",
    "",
    "   ",
    null,
    undefined,
    42,
    {},
  ])("is not an address: %j", (input) => {
    expect(normalizeCardSlug(input)).toBeNull()
  })
})

describe("normalizeCardPhone", () => {
  it.each([
    ["+43 664 8241498", "+436648241498"],
    ["0043 664 8241498", "+436648241498"],
    ["+43 (664) 824-1498", "+436648241498"],
    ["+43 664 824–1498", "+436648241498"],
    // Ten digits: one short for Spain, but a format check cannot know that
    ["+3445089402", "+3445089402"],
    // The bounds: 8 and 15 digits after the +
    ["+12345678", "+12345678"],
    ["+123456789012345", "+123456789012345"],
  ])("reads %j as %j", (input, expected) => {
    expect(normalizeCardPhone(input)).toBe(expected)
  })

  it.each<string | null | undefined>([
    "0664 8241498",
    "+1234567",
    "+1234567890123456",
    "+43 664 82x1498",
    "+",
    "",
    "   ",
    null,
    undefined,
  ])("is not international: %j", (input) => {
    expect(normalizeCardPhone(input)).toBeNull()
  })
})

describe("cardStatus", () => {
  it.each([
    [{ card_enabled: false, is_active: true, card_slug: "pirmin-troger" }, false, "off"],
    [{ card_enabled: true, is_active: false, card_slug: "pirmin-troger" }, false, "rep_inactive"],
    [{ card_enabled: true, is_active: true, card_slug: null }, false, "no_address"],
    [{ card_enabled: true, is_active: true, card_slug: "pirmin-troger" }, true, null],
    // The owner's first question is whether it is on, so "off" is named first
    [{ card_enabled: false, is_active: false, card_slug: null }, false, "off"],
  ])("%j is live %s, reason %s", (rep, live, reason) => {
    expect(cardStatus(rep)).toEqual({ live, reason })
  })
})

describe("cardRegion", () => {
  it("keeps places separated by commas as they are", () => {
    expect(cardRegion("Tirol, Österreich")).toBe("Tirol, Österreich")
  })

  it("collapses inner whitespace and trims", () => {
    expect(cardRegion("  Sales   Europe ")).toBe("Sales Europe")
  })

  it.each<string | null | undefined>(["", "  ", null, undefined])(
    "is empty for %j",
    (value) => {
      expect(cardRegion(value)).toBeNull()
    }
  )
})

describe("cardTitle", () => {
  it("keeps the title as it is written", () => {
    expect(cardTitle("Persönliche Beratung")).toBe("Persönliche Beratung")
  })

  it("collapses inner whitespace and trims", () => {
    expect(cardTitle("  Sales   Director ")).toBe("Sales Director")
  })

  it.each<string | null | undefined>(["", "  ", null, undefined])(
    "is empty for %j",
    (value) => {
      expect(cardTitle(value)).toBeNull()
    }
  )
})

describe("what leaves the backend", () => {
  const rep = {
    id: "srep_1",
    name: "Pirmin Troger",
    email: "pirmin@infinytree.com",
    phone: " +3445089402 ",
    notes: "private",
    payout_currency_code: "eur",
    client_link_code: "ABCDEFGH",
    auth_identity_id: "authid_1",
    is_active: true,
    card_enabled: true,
    card_slug: "pirmin-troger",
    card_title: " Sales  Director ",
    card_region: "Sales  Europe",
    card_whatsapp: true,
  }

  it("a public card is exactly six fields, whatever else the rep has", () => {
    expect(publicCard(rep)).toEqual({
      name: "Pirmin Troger",
      email: "pirmin@infinytree.com",
      phone: "+3445089402",
      title: "Sales Director",
      region: "Sales Europe",
      whatsapp: true,
    })
    expect(Object.keys(publicCard(rep)).sort()).toEqual([
      "email",
      "name",
      "phone",
      "region",
      "title",
      "whatsapp",
    ])
  })

  it("a rep without a phone, title or region has them as null, not missing", () => {
    expect(
      publicCard({
        ...rep,
        phone: null,
        card_title: null,
        card_region: undefined,
        card_whatsapp: false,
      })
    ).toEqual({
      name: "Pirmin Troger",
      email: "pirmin@infinytree.com",
      phone: null,
      title: null,
      region: null,
      whatsapp: false,
    })
    expect(publicCard({ ...rep, card_title: "   " }).title).toBeNull()
    expect(publicCard({ ...rep, phone: "   " }).phone).toBeNull()
  })

  it("a listed card is exactly three fields", () => {
    expect(listedCard({ ...rep, card_slug: "pirmin-troger" })).toEqual({
      slug: "pirmin-troger",
      name: "Pirmin Troger",
      region: "Sales Europe",
    })
    expect(Object.keys(listedCard({ ...rep, card_slug: "pirmin-troger" })).sort()).toEqual([
      "name",
      "region",
      "slug",
    ])
  })
})

describe("cardUrl", () => {
  it("is the shop's address, /team and the address", () => {
    expect(cardUrl("https://infinytree.com/", "pirmin-troger")).toBe(
      "https://infinytree.com/team/pirmin-troger"
    )
    expect(cardUrl("https://infinytree.com", "martin-wolf")).toBe(
      "https://infinytree.com/team/martin-wolf"
    )
  })

  it("is null without a shop address or without an address", () => {
    expect(cardUrl(undefined, "pirmin-troger")).toBeNull()
    expect(cardUrl("", "pirmin-troger")).toBeNull()
    expect(cardUrl("https://infinytree.com", null)).toBeNull()
    expect(cardUrl("https://infinytree.com", "")).toBeNull()
  })
})
