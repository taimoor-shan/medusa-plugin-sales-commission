import { PendingLine } from "../pending"
import { portalClients, portalPendingLines, portalStatementLines } from "../portal-view"
import { StatementEntryLine } from "../statement"

const line = (overrides: Partial<StatementEntryLine>): StatementEntryLine => ({
  kind: "direct",
  entry_type: null,
  source_id: "ce_x",
  sales_rep_id: "srep_peter",
  date: new Date("2026-11-05T10:00:00Z"),
  period: "2026-11",
  currency_code: "eur",
  order_id: "order_x",
  order_display_id: 1001,
  customer_id: "cus_1",
  source_sales_rep_id: null,
  client_name: "Green Office Kft.",
  base_amount: 180,
  rate: 10,
  amount: 18,
  order_currency_code: "eur",
  order_base_amount: 180,
  order_amount: 18,
  fx_rate: null,
  note: null,
  balance: 18,
  status: "earned",
  ...overrides,
})

const names = new Map([["srep_peter", "Peter Nagy"]])

describe("portalStatementLines", () => {
  it("shows a direct commission with its order number and client", () => {
    expect(portalStatementLines([line({})], names)).toEqual([
      {
        kind: "commission",
        date: "2026-11-05T10:00:00.000Z",
        currency_code: "eur",
        order_number: 1001,
        customer_id: "cus_1",
        client_name: "Green Office Kft.",
        referred_rep_name: null,
        net_value: 180,
        rate: 10,
        amount: 18,
        status: "earned",
        balance: 18,
        order_currency_code: null,
        order_amount: null,
        fx_rate: null,
        note: null,
      },
    ])
  })

  it("exposes only the allowed fields, whatever else the row carries", () => {
    const [shown] = portalStatementLines(
      [
        line({
          order_id: "order_secret",
          sales_rep_id: "srep_other",
          source_id: "ce_secret",
        }),
      ],
      names
    )

    expect(Object.keys(shown).sort()).toEqual([
      "amount",
      "balance",
      "client_name",
      "currency_code",
      "customer_id",
      "date",
      "fx_rate",
      "kind",
      "net_value",
      "note",
      "order_amount",
      "order_currency_code",
      "order_number",
      "rate",
      "referred_rep_name",
      "status",
    ])
    expect(JSON.stringify(shown)).not.toMatch(/order_secret|srep_other|ce_secret/)
  })

  it("explains a reversal in plain words", () => {
    const [reversal] = portalStatementLines(
      [
        line({
          kind: "reversal",
          entry_type: "direct",
          base_amount: -180,
          amount: -18,
          note: "order_canceled",
        }),
      ],
      names
    )

    expect([reversal.kind, reversal.order_number, reversal.amount, reversal.note]).toEqual(
      ["reversal", 1001, -18, "Order canceled"]
    )
  })

  it("sums Level 2 per referred rep without naming clients or orders", () => {
    const l2 = (n: number, base: number, amount: number) =>
      line({
        kind: "level2",
        source_id: `ce_${n}`,
        order_display_id: 2000 + n,
        customer_id: `cus_${n}`,
        client_name: `Secret Client ${n}`,
        source_sales_rep_id: "srep_peter",
        date: new Date(`2026-11-0${n}T10:00:00Z`),
        base_amount: base,
        rate: 5,
        amount,
      })

    const shown = portalStatementLines([l2(1, 180, 9), l2(2, 100, 5)], names)

    expect(shown).toEqual([
      {
        kind: "level2",
        date: "2026-11-02T10:00:00.000Z",
        currency_code: "eur",
        order_number: null,
        customer_id: null,
        client_name: null,
        referred_rep_name: "Peter Nagy",
        net_value: 280,
        rate: 5,
        amount: 14,
        status: "earned",
        balance: 18,
        order_currency_code: null,
        order_amount: null,
        fx_rate: null,
        note: null,
      },
    ])
    expect(JSON.stringify(shown)).not.toMatch(/Secret Client|cus_1|2001/)
  })

  it("keeps different Level 2 rates and currencies apart", () => {
    const l2 = (overrides: Partial<StatementEntryLine>) =>
      line({ kind: "level2", source_sales_rep_id: "srep_peter", ...overrides })

    const shown = portalStatementLines(
      [
        l2({ rate: 5, amount: 9 }),
        l2({ rate: 4, amount: 7.2 }),
        l2({ currency_code: "huf", rate: 5, base_amount: 10000, amount: 500 }),
      ],
      names
    )

    expect(shown.map((l) => [l.currency_code, l.rate, l.amount])).toEqual([
      ["eur", 5, 9],
      ["eur", 4, 7.2],
      ["huf", 5, 500],
    ])
  })

  it("shows adjustments with their reason and payouts with their reference", () => {
    const shown = portalStatementLines(
      [
        line({ kind: "adjustment", amount: -5, note: "Partial return on #1001", order_display_id: null, customer_id: null, client_name: null, base_amount: null, rate: null }),
        line({ kind: "payout", amount: 13, note: "Bank transfer 2026-12-02", order_display_id: null, customer_id: null, client_name: null, base_amount: null, rate: null }),
      ],
      names
    )

    expect(shown.map((l) => [l.kind, l.amount, l.note, l.order_number])).toEqual([
      ["adjustment", -5, "Partial return on #1001", null],
      ["payout", 13, "Bank transfer 2026-12-02", null],
    ])
  })

  it("shows what the order paid and the exchange rate when it was converted", () => {
    const [shown] = portalStatementLines(
      [
        line({
          currency_code: "huf",
          base_amount: 396500,
          amount: 39650,
          order_currency_code: "eur",
          order_base_amount: 1000,
          order_amount: 100,
          fx_rate: 396.5,
          balance: 39650,
        }),
      ],
      names
    )

    expect({
      currency: shown.currency_code,
      amount: shown.amount,
      order: [shown.order_currency_code, shown.order_amount],
      rate: shown.fx_rate,
    }).toEqual({ currency: "huf", amount: 39650, order: ["eur", 100], rate: 396.5 })
  })

  it("never exposes Level 2 conversion details, which belong to other reps' orders", () => {
    const [shown] = portalStatementLines(
      [
        line({
          kind: "level2",
          source_sales_rep_id: "srep_peter",
          currency_code: "huf",
          fx_rate: 396.5,
          order_currency_code: "eur",
          order_amount: 100,
        }),
      ],
      names
    )

    expect([shown.order_currency_code, shown.order_amount, shown.fx_rate]).toEqual([null, null, null])
  })

  it("falls back to a neutral name when the referred rep is unknown", () => {
    const [shown] = portalStatementLines(
      [line({ kind: "level2", source_sales_rep_id: "srep_gone" })],
      names
    )

    expect(shown.referred_rep_name).toBe("Another rep")
  })
})

describe("portalClients", () => {
  const assignment = {
    customer_id: "cus_1",
    client_name: "Green Office Kft.",
    commission_rate: 10,
    starts_at: new Date("2026-10-01T22:00:00Z"),
  }

  it("lists a current client with their month's turnover and commission", () => {
    expect(
      portalClients({ assignments: [assignment], lines: [line({})] })
    ).toEqual([
      {
        customer_id: "cus_1",
        client_name: "Green Office Kft.",
        current: true,
        commission_rate: 10,
        since: "2026-10-01T22:00:00.000Z",
        totals: [{ currency_code: "eur", turnover: 180, commission: 18 }],
      },
    ])
  })

  it("lists a current client without activity with no totals", () => {
    expect(portalClients({ assignments: [assignment], lines: [] })[0].totals).toEqual([])
  })

  it("nets reversals into the client's totals", () => {
    const [client] = portalClients({
      assignments: [assignment],
      lines: [
        line({}),
        line({ kind: "reversal", entry_type: "direct", base_amount: -180, amount: -18, note: "order_canceled" }),
      ],
    })

    expect(client.totals).toEqual([{ currency_code: "eur", turnover: 0, commission: 0 }])
  })

  it("keeps a former client that still has activity in the month", () => {
    const [client] = portalClients({ assignments: [], lines: [line({})] })

    expect(client).toEqual({
      customer_id: "cus_1",
      client_name: "Green Office Kft.",
      current: false,
      commission_rate: 10,
      since: null,
      totals: [{ currency_code: "eur", turnover: 180, commission: 18 }],
    })
  })

  it("ignores Level 2 and money lines, which belong to other reps' clients or to no client", () => {
    const clients = portalClients({
      assignments: [],
      lines: [
        line({ kind: "level2", customer_id: "cus_other", client_name: "Not Mine Kft.", source_sales_rep_id: "srep_peter" }),
        line({ kind: "adjustment", customer_id: null, client_name: null }),
      ],
    })

    expect(clients).toEqual([])
  })

  it("keeps currencies apart and orders clients by name", () => {
    const clients = portalClients({
      assignments: [
        { ...assignment, customer_id: "cus_2", client_name: "Blue Plants Kft." },
        assignment,
      ],
      lines: [
        line({}),
        line({ currency_code: "huf", base_amount: 50000, amount: 5000 }),
      ],
    })

    expect(clients.map((c) => c.client_name)).toEqual(["Blue Plants Kft.", "Green Office Kft."])
    expect(clients[1].totals).toEqual([
      { currency_code: "eur", turnover: 180, commission: 18 },
      { currency_code: "huf", turnover: 50000, commission: 5000 },
    ])
  })
})

describe("portalPendingLines", () => {
  const pending = (overrides: Partial<PendingLine> = {}): PendingLine => ({
    sales_rep_id: "srep_peter",
    type: "direct",
    order_id: "order_secret",
    order_display_id: 1051,
    order_created_at: new Date("2026-10-05T09:00:00Z"),
    customer_id: "cus_1",
    client_name: "Green Office Kft.",
    source_sales_rep_id: null,
    currency_code: "eur",
    base_amount: 180,
    rate: 10,
    amount: 18,
    settlement_currency_code: "eur",
    settlement_amount: 18,
    settlement_base_amount: 180,
    fx_rate: null,
    ...overrides,
  })

  it("shows an unpaid order of the rep's own with what it would earn", () => {
    expect(portalPendingLines([pending()], names)).toEqual([
      {
        kind: "commission",
        date: "2026-10-05T09:00:00.000Z",
        currency_code: "eur",
        order_number: 1051,
        customer_id: "cus_1",
        client_name: "Green Office Kft.",
        referred_rep_name: null,
        net_value: 180,
        rate: 10,
        amount: 18,
        status: "pending",
        balance: null,
        order_currency_code: null,
        order_amount: null,
        fx_rate: null,
        note: null,
      },
    ])
  })

  it("exposes only the allowed fields", () => {
    const [shown] = portalPendingLines([pending()], names)

    expect(JSON.stringify(shown)).not.toMatch(/order_secret|srep_peter/)
  })

  it("shows the expected amount in the payout currency with what the order is", () => {
    const [shown] = portalPendingLines(
      [
        pending({
          settlement_currency_code: "huf",
          settlement_amount: 7200,
          settlement_base_amount: 72000,
          fx_rate: 400,
        }),
      ],
      names
    )

    expect([shown.currency_code, shown.amount, shown.net_value, shown.order_currency_code, shown.order_amount, shown.fx_rate])
      .toEqual(["huf", 7200, 72000, "eur", 18, 400])
  })

  it("sums Level 2 per referred rep without naming clients or orders", () => {
    const l2 = (n: number) =>
      pending({
        type: "level2",
        order_id: `order_${n}`,
        order_display_id: 2000 + n,
        customer_id: `cus_${n}`,
        client_name: `Secret Client ${n}`,
        source_sales_rep_id: "srep_peter",
        order_created_at: new Date(`2026-10-0${n}T09:00:00Z`),
        rate: 5,
        amount: 9,
        settlement_amount: 9,
      })

    const shown = portalPendingLines([l2(1), l2(2)], names)

    expect(shown).toHaveLength(1)
    expect([shown[0].kind, shown[0].referred_rep_name, shown[0].net_value, shown[0].amount]).toEqual([
      "level2", "Peter Nagy", 360, 18,
    ])
    expect(JSON.stringify(shown)).not.toMatch(/Secret Client|cus_1|2001/)
  })

  it("lists the oldest order first", () => {
    const shown = portalPendingLines(
      [
        pending({ order_display_id: 1052, order_created_at: new Date("2026-10-06T09:00:00Z") }),
        pending({ order_display_id: 1051 }),
      ],
      names
    )

    expect(shown.map((l) => l.order_number)).toEqual([1051, 1052])
  })
})
