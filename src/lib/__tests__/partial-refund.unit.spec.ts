import {
  partialRefundAdjustments,
  partialRefundOffsets,
  PartialRefundEntry,
} from "../partial-refund"

const direct: PartialRefundEntry = {
  id: "sce_direct",
  sales_rep_id: "srep_peter",
  type: "direct",
  order_id: "order_1",
  order_display_id: 1001,
  currency_code: "eur",
  amount: 18,
}
const level2: PartialRefundEntry = {
  id: "sce_l2",
  sales_rep_id: "srep_john",
  type: "level2",
  order_id: "order_1",
  order_display_id: 1001,
  currency_code: "eur",
  amount: 9,
}

describe("partialRefundAdjustments", () => {
  it("takes back the refunded share of every entry, direct and Level 2", () => {
    const drafts = partialRefundAdjustments({
      entries: [direct, level2],
      share: 0.5,
      previous: [],
    })

    expect(drafts).toEqual([
      expect.objectContaining({
        sales_rep_id: "srep_peter",
        currency_code: "eur",
        amount: -9,
        kind: "partial_refund",
        source_id: "sce_direct",
        order_id: "order_1",
      }),
      expect.objectContaining({
        sales_rep_id: "srep_john",
        currency_code: "eur",
        amount: -4.5,
        kind: "partial_refund",
        source_id: "sce_l2",
      }),
    ])
  })

  it("says which order and how much was refunded", () => {
    const [first] = partialRefundAdjustments({
      entries: [direct],
      share: 50 / 241.3,
      previous: [],
    })

    expect(first.reason).toBe("Partial refund of order #1001: 20.7% refunded")
  })

  it("names no order and no client for Level 2, which belongs to another rep's client", () => {
    const [, second] = partialRefundAdjustments({
      entries: [direct, level2],
      share: 0.25,
      previous: [],
    })

    expect(second.order_id).toBeNull()
    expect(second.reason).toBe("Partial refund of a referred rep's client order: 25% refunded")
    expect(JSON.stringify(second)).not.toContain("1001")
    expect(JSON.stringify(second)).not.toContain("order_1")
  })

  it("rounds each amount to its currency", () => {
    const huf = { ...direct, currency_code: "huf", amount: 7200 }
    const eur = { ...direct, id: "sce_other", amount: 18 }

    const [forint, euro] = partialRefundAdjustments({
      entries: [huf, eur],
      share: 1 / 3,
      previous: [],
    })

    expect(forint.amount).toBe(-2400)
    expect(euro.amount).toBe(-6)
    const [odd] = partialRefundAdjustments({
      entries: [{ ...huf, amount: 1001 }],
      share: 0.3333,
      previous: [],
    })
    expect(odd.amount).toBe(-334)
  })

  it("works in the currency the rep is paid in, at the rate fixed when it was earned", () => {
    const converted = {
      ...direct,
      settlement_currency_code: "huf",
      settlement_amount: 7200,
    }

    const [draft] = partialRefundAdjustments({
      entries: [converted],
      share: 0.5,
      previous: [],
    })

    expect(draft.currency_code).toBe("huf")
    expect(draft.amount).toBe(-3600)
  })

  it("adds only what a further refund takes back", () => {
    const drafts = partialRefundAdjustments({
      entries: [direct],
      share: 0.75,
      previous: [{ source_id: "sce_direct", amount: -9 }],
    })

    expect(drafts.map((d) => d.amount)).toEqual([-4.5])
  })

  it("does nothing when there is nothing new to take back", () => {
    const drafts = partialRefundAdjustments({
      entries: [direct, level2],
      share: 0.5,
      previous: [
        { source_id: "sce_direct", amount: -9 },
        { source_id: "sce_l2", amount: -4.5 },
      ],
    })

    expect(drafts).toEqual([])
  })

  it("gives back what a refund that shrank had taken", () => {
    const drafts = partialRefundAdjustments({
      entries: [direct],
      share: 0.25,
      previous: [{ source_id: "sce_direct", amount: -9 }],
    })

    expect(drafts.map((d) => d.amount)).toEqual([4.5])
  })

  it("counts the earlier adjustments of each entry apart", () => {
    const drafts = partialRefundAdjustments({
      entries: [direct, level2],
      share: 0.5,
      previous: [
        { source_id: "sce_direct", amount: -3 },
        { source_id: "sce_direct", amount: -3 },
        { source_id: "other_entry", amount: -100 },
      ],
    })

    expect(drafts.map((d) => [d.source_id, d.amount])).toEqual([
      ["sce_direct", -3],
      ["sce_l2", -4.5],
    ])
  })

  it("does nothing when nothing was refunded", () => {
    expect(
      partialRefundAdjustments({ entries: [direct], share: 0, previous: [] })
    ).toEqual([])
  })
})

describe("partialRefundOffsets", () => {
  const previous = [
    { source_id: "sce_direct", amount: -9 },
    { source_id: "sce_l2", amount: -4.5 },
  ]

  it("gives back every partial refund when the whole order is voided", () => {
    const drafts = partialRefundOffsets({
      entries: [direct, level2],
      previous,
      why: "order_canceled",
    })

    expect(drafts.map((d) => [d.sales_rep_id, d.amount, d.source_id])).toEqual([
      ["srep_peter", 9, "sce_direct"],
      ["srep_john", 4.5, "sce_l2"],
    ])
    expect(drafts[0].reason).toBe(
      "Offsets the partial refunds of order #1001: the order was canceled"
    )
    expect(drafts[1].reason).toBe(
      "Offsets earlier partial refunds: the order was canceled"
    )
  })

  it("says when the order was refunded in full", () => {
    const [first] = partialRefundOffsets({
      entries: [direct],
      previous,
      why: "order_refunded",
    })

    expect(first.reason).toContain("refunded in full")
  })

  it("leaves entries without partial refunds alone, and a settled pair too", () => {
    expect(
      partialRefundOffsets({ entries: [direct], previous: [], why: "order_canceled" })
    ).toEqual([])
    expect(
      partialRefundOffsets({
        entries: [direct],
        previous: [
          { source_id: "sce_direct", amount: -9 },
          { source_id: "sce_direct", amount: 9 },
        ],
        why: "order_canceled",
      })
    ).toEqual([])
  })

  it("works in the settlement currency", () => {
    const converted = { ...direct, settlement_currency_code: "huf", settlement_amount: 7200 }

    const [draft] = partialRefundOffsets({
      entries: [converted],
      previous: [{ source_id: "sce_direct", amount: -3600 }],
      why: "order_canceled",
    })

    expect(draft.currency_code).toBe("huf")
    expect(draft.amount).toBe(3600)
  })
})
