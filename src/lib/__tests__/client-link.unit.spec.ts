import {
  CLIENT_LINK_CODE_LENGTH,
  ClientLinkFacts,
  clientLinkUrl,
  decideClientLink,
  needsOwnerAttention,
  newClientLinkCode,
  normalizeClientLinkCode,
  referredClientStatus,
} from "../client-link"

describe("newClientLinkCode", () => {
  it("is 8 characters from an alphabet without look-alikes", () => {
    for (let i = 0; i < 200; i++) {
      const code = newClientLinkCode()

      expect(code).toHaveLength(CLIENT_LINK_CODE_LENGTH)
      expect(code).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{8}$/)
    }
  })

  it("doesn't repeat", () => {
    const codes = new Set(Array.from({ length: 2000 }, newClientLinkCode))

    expect(codes.size).toBe(2000)
  })
})

describe("normalizeClientLinkCode", () => {
  it.each([
    ["k7m2qx9p", "K7M2QX9P"],
    ["  K7M2QX9P  ", "K7M2QX9P"],
    ["K7M2-QX9P", "K7M2QX9P"],
    ["k7m2 qx9p", "K7M2QX9P"],
  ])("reads %j as %s", (input, code) => {
    expect(normalizeClientLinkCode(input)).toBe(code)
  })

  it.each([
    ["not a string", 12345678],
    ["nothing", undefined],
    ["null", null],
    ["empty", ""],
    ["too short", "ABC12"],
    ["too long", "ABCDEFGHJKMNP"],
    ["punctuation", "K7M2$QX9"],
    ["markup", "<script>"],
    ["a path", "../etc/passwd"],
  ])("rejects %s", (_name, input) => {
    expect(normalizeClientLinkCode(input)).toBeNull()
  })
})

describe("clientLinkUrl", () => {
  it("puts the code on the storefront's address", () => {
    expect(clientLinkUrl("https://infinytree.com", "K7M2QX9P")).toBe(
      "https://infinytree.com/?ref=K7M2QX9P"
    )
    expect(clientLinkUrl("https://infinytree.com///", "K7M2QX9P")).toBe(
      "https://infinytree.com/?ref=K7M2QX9P"
    )
  })

  it("has no link without a storefront address", () => {
    expect(clientLinkUrl(undefined, "K7M2QX9P")).toBeNull()
    expect(clientLinkUrl("", "K7M2QX9P")).toBeNull()
  })
})

describe("decideClientLink", () => {
  const rep = { email: "peter@example.com", is_active: true, default_client_rate: 10 }
  const facts = (overrides: Partial<ClientLinkFacts> = {}): ClientLinkFacts => ({
    rep,
    customerEmail: "buyer@greenoffice.example",
    existingClient: false,
    ...overrides,
  })

  it("links a new client to the rep at the rep's rate", () => {
    expect(decideClientLink(facts())).toEqual({ outcome: "credited", rate: 10 })
  })

  it("keeps a rate of zero: a link that only tracks", () => {
    expect(
      decideClientLink(facts({ rep: { ...rep, default_client_rate: 0 } }))
    ).toEqual({ outcome: "credited", rate: 0 })
  })

  it("does nothing for a code no rep has", () => {
    expect(decideClientLink(facts({ rep: null }))).toEqual({
      outcome: "unknown_code",
      rate: null,
    })
  })

  it("doesn't link to a rep who can't take clients", () => {
    expect(
      decideClientLink(facts({ rep: { ...rep, is_active: false } })).outcome
    ).toBe("rep_inactive")
  })

  it("doesn't link a rep's own account, whatever the case of the email", () => {
    expect(
      decideClientLink(facts({ customerEmail: "Peter@Example.com " })).outcome
    ).toBe("own_account")
  })

  it("never takes someone who is a client already", () => {
    expect(decideClientLink(facts({ existingClient: true })).outcome).toBe(
      "existing_client"
    )
  })

  it("waits for a rep's rate rather than guessing one", () => {
    expect(
      decideClientLink(facts({ rep: { ...rep, default_client_rate: null } })).outcome
    ).toBe("no_rate")
  })

  describe("when several things are wrong, the first of them is the outcome", () => {
    it("an inactive rep without a rate is inactive", () => {
      expect(
        decideClientLink(
          facts({ rep: { ...rep, is_active: false, default_client_rate: null } })
        ).outcome
      ).toBe("rep_inactive")
    })

    it("an existing client of a rep without a rate is just an existing client", () => {
      expect(
        decideClientLink(
          facts({
            existingClient: true,
            rep: { ...rep, default_client_rate: null },
          })
        ).outcome
      ).toBe("existing_client")
    })

    it("the rep's own account is that, even when it also looks like an existing client", () => {
      expect(
        decideClientLink(
          facts({ customerEmail: rep.email, existingClient: true })
        ).outcome
      ).toBe("own_account")
    })
  })
})

describe("needsOwnerAttention", () => {
  it("is for the cases where someone meant to be linked wasn't", () => {
    expect(needsOwnerAttention("no_rate")).toBe(true)
    expect(needsOwnerAttention("rep_inactive")).toBe(true)
    expect(needsOwnerAttention("own_account")).toBe(true)
  })

  it("isn't for a success or for noise", () => {
    expect(needsOwnerAttention("credited")).toBe(false)
    expect(needsOwnerAttention("unknown_code")).toBe(false)
    expect(needsOwnerAttention("existing_client")).toBe(false)
  })
})

describe("referredClientStatus", () => {
  it("starts at registered, then ordered, then paid", () => {
    expect(referredClientStatus({ orders: 0, commissionEntries: 0 })).toBe("registered")
    expect(referredClientStatus({ orders: 2, commissionEntries: 0 })).toBe("ordered")
    expect(referredClientStatus({ orders: 2, commissionEntries: 1 })).toBe("paid")
  })

  it("is paid once commission exists, even if the orders aren't counted", () => {
    expect(referredClientStatus({ orders: 0, commissionEntries: 3 })).toBe("paid")
  })
})
