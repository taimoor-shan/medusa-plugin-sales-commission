import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SALES_COMMISSION_MODULE } from "../../../modules/sales-commission"
import { GET as getCard } from "../[slug]/route"
import { GET as listCards } from "../route"

type Row = Record<string, unknown>

/** A rep as the module returns it: everything, so a leak would show */
const repRow = (overrides: Row = {}): Row => ({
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
  ...overrides,
})

/** A request whose module service lists the given rows, and a response that records what it is told */
const setup = (rows: Row[], params: Record<string, string> = {}) => {
  const listSalesReps = jest.fn().mockResolvedValue(rows)
  const resolve = jest.fn(() => ({ listSalesReps }))
  const headers: Record<string, string> = {}
  const json = jest.fn()
  const status = jest.fn()

  return {
    req: { params, scope: { resolve } } as unknown as MedusaRequest,
    res: {
      setHeader: (name: string, value: string) => {
        headers[name] = value
      },
      json,
      status,
    } as unknown as MedusaResponse,
    listSalesReps,
    resolve,
    headers,
    json,
    status,
  }
}

describe("GET /sales-cards/:slug", () => {
  it("answers the six public fields of the card and nothing else", async () => {
    const { req, res, json } = setup([repRow()], { slug: "Pirmin-Troger" })

    await getCard(req, res)

    expect(json).toHaveBeenCalledTimes(1)
    expect(json).toHaveBeenCalledWith({
      card: {
        name: "Pirmin Troger",
        email: "pirmin@infinytree.com",
        phone: "+3445089402",
        title: "Sales Director",
        region: "Sales Europe",
        whatsapp: true,
      },
    })
    expect(Object.keys(json.mock.calls[0][0].card).sort()).toEqual([
      "email",
      "name",
      "phone",
      "region",
      "title",
      "whatsapp",
    ])
  })

  it("asks the module for a live card only, by the address in lowercase", async () => {
    const { req, res, listSalesReps, resolve } = setup([repRow()], {
      slug: "Pirmin-Troger",
    })

    await getCard(req, res)

    expect(resolve).toHaveBeenCalledWith(SALES_COMMISSION_MODULE)
    expect(listSalesReps).toHaveBeenCalledWith(
      { card_slug: "pirmin-troger", card_enabled: true, is_active: true },
      { take: 1 }
    )
  })

  it("answers { card: null } with a 200 for an address nobody has", async () => {
    const { req, res, json, status } = setup([], { slug: "martin-wolf" })

    await getCard(req, res)

    expect(json).toHaveBeenCalledTimes(1)
    expect(json).toHaveBeenCalledWith({ card: null })
    expect(status).not.toHaveBeenCalled()
  })

  it("does not even ask the module about something that is not an address", async () => {
    const { req, res, json, listSalesReps } = setup([repRow()], { slug: "a.b" })

    await getCard(req, res)

    expect(listSalesReps).not.toHaveBeenCalled()
    expect(json).toHaveBeenCalledWith({ card: null })
  })

  it.each([
    ["a card", [repRow()], { slug: "pirmin-troger" }],
    ["no card", [], { slug: "martin-wolf" }],
  ])("is never cached and never an error status for %s", async (_label, rows, params) => {
    const { req, res, headers, json, status } = setup(rows, params)

    await getCard(req, res)

    expect(headers["Cache-Control"]).toBe("no-store")
    expect(json).toHaveBeenCalledTimes(1)
    expect(status).not.toHaveBeenCalled()
  })
})

describe("GET /sales-cards", () => {
  const team = [
    repRow({ name: "zoe", card_slug: "zoe", card_region: "Tirol, Österreich" }),
    repRow({ name: "Anna", card_slug: "anna-b", card_region: null }),
    repRow({ name: "Martin Wolf", card_slug: "martin-wolf", card_region: "Wien" }),
  ]

  it("lists the live cards as slug, name and region, by name whatever the case", async () => {
    const { req, res, json } = setup(team)

    await listCards(req, res)

    expect(json).toHaveBeenCalledTimes(1)
    expect(json).toHaveBeenCalledWith({
      cards: [
        { slug: "anna-b", name: "Anna", region: null },
        { slug: "martin-wolf", name: "Martin Wolf", region: "Wien" },
        { slug: "zoe", name: "zoe", region: "Tirol, Österreich" },
      ],
    })
    for (const card of json.mock.calls[0][0].cards) {
      expect(Object.keys(card).sort()).toEqual(["name", "region", "slug"])
    }
  })

  it("puts two reps with the same name in the order of their addresses, so the page never reshuffles", async () => {
    const { req, res, json } = setup([
      repRow({ name: "Martin Wolf", card_slug: "martin-wolf-2" }),
      repRow({ name: "martin wolf", card_slug: "martin-wolf" }),
    ])

    await listCards(req, res)

    expect(
      json.mock.calls[0][0].cards.map((card: { slug: string }) => card.slug)
    ).toEqual(["martin-wolf", "martin-wolf-2"])
  })

  it("asks the module for every live card that has an address, not a first page", async () => {
    const { req, res, listSalesReps, resolve } = setup(team)

    await listCards(req, res)

    expect(resolve).toHaveBeenCalledWith(SALES_COMMISSION_MODULE)
    expect(listSalesReps).toHaveBeenCalledWith(
      { card_enabled: true, is_active: true, card_slug: { $ne: null } },
      { take: null }
    )
  })

  it("answers { cards: [] } when none is live", async () => {
    const { req, res, json, status } = setup([])

    await listCards(req, res)

    expect(json).toHaveBeenCalledTimes(1)
    expect(json).toHaveBeenCalledWith({ cards: [] })
    expect(status).not.toHaveBeenCalled()
  })

  it("is never cached", async () => {
    const { req, res, headers } = setup(team)

    await listCards(req, res)

    expect(headers["Cache-Control"]).toBe("no-store")
  })
})
