import { portalRecruits, RecruitInvite, RecruitReferral } from "../recruits"
import { StatementLine } from "../report"

const now = new Date("2026-10-07T10:00:00Z")
const period = "2026-10"

const invite = (overrides: Partial<RecruitInvite> = {}): RecruitInvite => ({
  id: "srinv_1",
  name: "Gabor Szabo",
  email: "gabor@example.com",
  note: "Met at the fair",
  status: "invited",
  expires_at: new Date("2026-10-21T10:00:00Z"),
  created_at: new Date("2026-10-07T09:00:00Z"),
  applicant_name: null,
  sales_rep_id: null,
  ...overrides,
})

const level2Line = (overrides: Partial<StatementLine> = {}): StatementLine => ({
  kind: "level2",
  entry_type: null,
  source_id: "srce_1",
  sales_rep_id: "srep_peter",
  date: new Date("2026-10-05T10:00:00Z"),
  period,
  currency_code: "eur",
  order_id: "order_1",
  order_display_id: 1001,
  customer_id: "cus_secret",
  source_sales_rep_id: "srep_anna",
  client_name: "Secret Client Kft.",
  base_amount: 1000,
  rate: 2,
  amount: 20,
  order_currency_code: "eur",
  order_base_amount: 1000,
  order_amount: 20,
  fx_rate: null,
  note: null,
  ...overrides,
})

const annaReferral: RecruitReferral = {
  referrer_sales_rep_id: "srep_peter",
  referred_sales_rep_id: "srep_anna",
  level2_rate: 2,
  ends_at: null,
  expires_at: new Date("2028-10-06T22:00:00Z"),
}

const view = (
  overrides: Partial<Parameters<typeof portalRecruits>[0]> = {}
) =>
  portalRecruits({
    recruiterId: "srep_peter",
    invites: [],
    reps: [],
    referrals: [],
    lines: [],
    period,
    now,
    ...overrides,
  })

describe("portalRecruits", () => {
  it("shows an invite that is waiting for the candidate, with when the link ends", () => {
    const [recruit] = view({ invites: [invite()] })

    expect(recruit).toEqual({
      id: "srinv_1",
      name: "Gabor Szabo",
      email: "gabor@example.com",
      status: "invited",
      invited_at: "2026-10-07T09:00:00.000Z",
      expires_at: "2026-10-21T10:00:00.000Z",
      note: "Met at the fair",
      level2_rate: null,
      level2_until: null,
      level2_this_month: [],
      level2_total: [],
    })
  })

  it("calls an invite whose link ran out expired, and keeps showing when", () => {
    const [recruit] = view({
      invites: [invite({ expires_at: new Date("2026-10-06T00:00:00Z") })],
    })

    expect(recruit.status).toBe("expired")
    expect(recruit.expires_at).toBe("2026-10-06T00:00:00.000Z")
  })

  it("shows the candidate's own name once they have applied, waiting for the owner", () => {
    const [recruit] = view({
      invites: [invite({ status: "applied", applicant_name: "Szabó Gábor" })],
    })

    expect(recruit.status).toBe("pending_approval")
    expect(recruit.name).toBe("Szabó Gábor")
    expect(recruit.expires_at).toBeNull()
  })

  it("lists a declined candidate without why", () => {
    const [recruit] = view({
      invites: [
        invite({ status: "declined", ...({ decision_reason: "Not a fit" } as object) }),
      ],
    })

    expect(recruit.status).toBe("declined")
    expect(JSON.stringify(recruit)).not.toContain("Not a fit")
  })

  it("leaves canceled invites out", () => {
    expect(view({ invites: [invite({ status: "canceled" })] })).toEqual([])
  })

  it("shows an approved recruit as active with the terms and Level 2 earned", () => {
    const [recruit] = view({
      invites: [invite({ status: "approved", sales_rep_id: "srep_anna" })],
      reps: [{ id: "srep_anna", is_active: true }],
      referrals: [annaReferral],
      lines: [
        level2Line({ amount: 20 }),
        level2Line({ source_id: "srce_2", amount: 30, period: "2026-09" }),
      ],
    })

    expect(recruit.status).toBe("active")
    expect(recruit.level2_rate).toBe(2)
    expect(recruit.level2_until).toBe("2028-10-06T22:00:00.000Z")
    expect(recruit.level2_this_month).toEqual([{ currency_code: "eur", amount: 20 }])
    expect(recruit.level2_total).toEqual([{ currency_code: "eur", amount: 50 }])
  })

  it("takes reversed Level 2 off what the recruit earned", () => {
    const [recruit] = view({
      invites: [invite({ status: "approved", sales_rep_id: "srep_anna" })],
      reps: [{ id: "srep_anna", is_active: true }],
      lines: [
        level2Line({ amount: 20, period: "2026-09" }),
        level2Line({ kind: "reversal", entry_type: "level2", amount: -20 }),
      ],
    })

    expect(recruit.level2_this_month).toEqual([{ currency_code: "eur", amount: -20 }])
    expect(recruit.level2_total).toEqual([{ currency_code: "eur", amount: 0 }])
  })

  it("only counts Level 2 from this recruit, never direct commission or other recruits", () => {
    const [recruit] = view({
      invites: [invite({ status: "approved", sales_rep_id: "srep_anna" })],
      reps: [{ id: "srep_anna", is_active: true }],
      lines: [
        level2Line({ amount: 20 }),
        level2Line({ source_id: "x", source_sales_rep_id: "srep_other", amount: 99 }),
        level2Line({ source_id: "y", kind: "direct", source_sales_rep_id: null, amount: 500 }),
        level2Line({ source_id: "z", kind: "reversal", entry_type: "direct", amount: -7 }),
      ],
    })

    expect(recruit.level2_total).toEqual([{ currency_code: "eur", amount: 20 }])
  })

  it("keeps a rep paid in two currencies apart", () => {
    const [recruit] = view({
      invites: [invite({ status: "approved", sales_rep_id: "srep_anna" })],
      reps: [{ id: "srep_anna", is_active: true }],
      lines: [
        level2Line({ amount: 20 }),
        level2Line({ source_id: "b", currency_code: "huf", amount: 8000 }),
        level2Line({ source_id: "c", currency_code: "eur", amount: 5.25 }),
      ],
    })

    expect(recruit.level2_this_month).toEqual([
      { currency_code: "eur", amount: 25.25 },
      { currency_code: "huf", amount: 8000 },
    ])
  })

  it("calls a recruit whose rep was deactivated or removed inactive", () => {
    const approved = invite({ status: "approved", sales_rep_id: "srep_anna" })

    expect(
      view({ invites: [approved], reps: [{ id: "srep_anna", is_active: false }] })[0].status
    ).toBe("inactive")
    expect(view({ invites: [approved], reps: [] })[0].status).toBe("inactive")
  })

  it("shows no terms when someone else's referral covers the recruit now", () => {
    const [recruit] = view({
      invites: [invite({ status: "approved", sales_rep_id: "srep_anna" })],
      reps: [{ id: "srep_anna", is_active: true }],
      referrals: [
        { ...annaReferral, ends_at: new Date("2026-10-01T00:00:00Z") },
        { ...annaReferral, referrer_sales_rep_id: "srep_john" },
      ],
    })

    expect(recruit.level2_rate).toBeNull()
    expect(recruit.level2_until).toBeNull()
  })

  it("lists active recruits first, then waiting ones, newest first within a group", () => {
    const result = view({
      invites: [
        invite({ id: "declined", status: "declined" }),
        invite({
          id: "invited_old",
          created_at: new Date("2026-10-01T09:00:00Z"),
        }),
        invite({ id: "applied", status: "applied" }),
        invite({
          id: "invited_new",
          created_at: new Date("2026-10-06T09:00:00Z"),
        }),
        invite({ id: "active", status: "approved", sales_rep_id: "srep_anna" }),
      ],
      reps: [{ id: "srep_anna", is_active: true }],
    })

    expect(result.map((recruit) => recruit.id)).toEqual([
      "active",
      "applied",
      "invited_new",
      "invited_old",
      "declined",
    ])
  })

  it("exposes only the named fields", () => {
    const [recruit] = view({
      invites: [
        invite({
          status: "approved",
          sales_rep_id: "srep_anna",
          ...({
            applicant_phone: "+36 30 555 0142",
            applicant_company: "Szabó Bt.",
            token_hash: "abc",
            decision_reason: "x",
          } as object),
        }),
      ],
      reps: [{ id: "srep_anna", is_active: true }],
      lines: [level2Line()],
    })

    expect(Object.keys(recruit).sort()).toEqual([
      "email",
      "expires_at",
      "id",
      "invited_at",
      "level2_rate",
      "level2_this_month",
      "level2_total",
      "level2_until",
      "name",
      "note",
      "status",
    ])
    const text = JSON.stringify(recruit)
    for (const secret of ["Secret Client", "cus_secret", "1001", "555", "Bt.", "abc", "srep_anna"]) {
      expect(text).not.toContain(secret)
    }
  })
})
