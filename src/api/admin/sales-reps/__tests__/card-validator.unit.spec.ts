import { AdminUpdateSalesRepCard } from "../validators"

describe("AdminUpdateSalesRepCard", () => {
  it("takes an empty body: nothing to change", () => {
    expect(AdminUpdateSalesRepCard.parse({})).toEqual({})
  })

  it("takes all four settings, with the address trimmed", () => {
    expect(
      AdminUpdateSalesRepCard.parse({
        enabled: true,
        slug: " pirmin-troger ",
        region: "Sales Europe",
        whatsapp: false,
      })
    ).toEqual({
      enabled: true,
      slug: "pirmin-troger",
      region: "Sales Europe",
      whatsapp: false,
    })
  })

  it("takes null to clear the address or the region", () => {
    expect(AdminUpdateSalesRepCard.parse({ slug: null, region: null })).toEqual({
      slug: null,
      region: null,
    })
  })

  it("leaves out what it isn't given, so a save can't undo it", () => {
    const parsed = AdminUpdateSalesRepCard.parse({ whatsapp: false })

    expect(Object.keys(parsed)).toEqual(["whatsapp"])
  })

  it("refuses a switch that is not a true or false", () => {
    expect(AdminUpdateSalesRepCard.safeParse({ enabled: "yes" }).success).toBe(false)
    expect(AdminUpdateSalesRepCard.safeParse({ whatsapp: 1 }).success).toBe(false)
  })

  it("takes a region of 120 characters and refuses 121", () => {
    expect(AdminUpdateSalesRepCard.safeParse({ region: "a".repeat(120) }).success).toBe(true)
    expect(AdminUpdateSalesRepCard.safeParse({ region: "a".repeat(121) }).success).toBe(false)
  })

  it("only guards the size of an address: the 3 to 60 rule is the module's, with a reason", () => {
    expect(AdminUpdateSalesRepCard.safeParse({ slug: "a".repeat(200) }).success).toBe(true)
    expect(AdminUpdateSalesRepCard.safeParse({ slug: "a".repeat(201) }).success).toBe(false)
    expect(AdminUpdateSalesRepCard.safeParse({ slug: "ab" }).success).toBe(true)
  })

  it("drops anything else, so this route can't change the rep", () => {
    expect(
      AdminUpdateSalesRepCard.parse({ enabled: true, is_active: false, card_slug: "x", email: "a@b.c" })
    ).toEqual({ enabled: true })
  })
})
