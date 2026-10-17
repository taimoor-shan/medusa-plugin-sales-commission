import {
  RepDeletionFacts,
  repDeletionBlockers,
  repDeletionMessage,
} from "../rep-deletion"

const NOTHING: RepDeletionFacts = {
  commission_entries: 0,
  adjustments: 0,
  payouts: 0,
  clients: 0,
  recruits: 0,
  applications: 0,
  unpaid_orders: 0,
}

const blockersFor = (facts: Partial<RepDeletionFacts>) =>
  repDeletionBlockers({ ...NOTHING, ...facts })

describe("repDeletionBlockers", () => {
  it("lets a rep with nothing on record be deleted", () => {
    expect(blockersFor({})).toEqual([])
  })

  describe("money on record", () => {
    it("names what is there", () => {
      expect(blockersFor({ commission_entries: 3 })).toEqual([
        { code: "money", count: 3, message: "Has 3 commission entries on record" },
      ])
      expect(blockersFor({ adjustments: 1 })[0].message).toBe(
        "Has 1 adjustment on record"
      )
      expect(blockersFor({ payouts: 2 })[0].message).toBe(
        "Has 2 payouts on record"
      )
    })

    it("lists several kinds in one sentence, and counts them together", () => {
      const [money] = blockersFor({
        commission_entries: 1,
        adjustments: 2,
        payouts: 1,
      })

      expect(money.message).toBe(
        "Has 1 commission entry, 2 adjustments and 1 payout on record"
      )
      expect(money.count).toBe(4)
      expect(blockersFor({ commission_entries: 1, payouts: 1 })[0].message).toBe(
        "Has 1 commission entry and 1 payout on record"
      )
    })
  })

  it("asks to move or end current clients first", () => {
    expect(blockersFor({ clients: 1 })).toEqual([
      {
        code: "clients",
        count: 1,
        message: "Has 1 current client. Move or end them first",
      },
    ])
    expect(blockersFor({ clients: 4 })[0].message).toContain("4 current clients")
  })

  it("asks to end a Level 2 link that is still running", () => {
    expect(blockersFor({ recruits: 2 })).toEqual([
      {
        code: "recruits",
        count: 2,
        message: "Is the Level 2 referrer of 2 reps. End the link first",
      },
    ])
    expect(blockersFor({ recruits: 1 })[0].message).toContain("1 rep.")
  })

  it("waits for applications that need the owner's decision", () => {
    expect(blockersFor({ applications: 1 })[0].message).toBe(
      "1 application from their recruits is waiting for a decision"
    )
    expect(blockersFor({ applications: 3 })[0].message).toBe(
      "3 applications from their recruits are waiting for a decision"
    )
  })

  it("waits for unpaid orders that would still earn commission", () => {
    expect(blockersFor({ unpaid_orders: 1 })[0].message).toBe(
      "1 unpaid order would still earn them commission once paid"
    )
    expect(blockersFor({ unpaid_orders: 5 })[0].message).toContain("5 unpaid orders")
  })

  it("reports everything that is in the way, money first", () => {
    const blockers = blockersFor({
      unpaid_orders: 1,
      clients: 2,
      payouts: 1,
      recruits: 1,
      applications: 1,
    })

    expect(blockers.map((blocker) => blocker.code)).toEqual([
      "money",
      "clients",
      "recruits",
      "applications",
      "unpaid_orders",
    ])
  })
})

describe("repDeletionMessage", () => {
  it("puts the reasons in one sentence for the API", () => {
    const message = repDeletionMessage(
      blockersFor({ payouts: 1, clients: 2 })
    )

    expect(message).toBe(
      "This rep can't be deleted: Has 1 payout on record; Has 2 current clients. Move or end them first"
    )
  })
})
