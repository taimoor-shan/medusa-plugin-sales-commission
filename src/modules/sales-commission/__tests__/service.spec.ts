import { moduleIntegrationTestRunner } from "@medusajs/test-utils"
import { SALES_COMMISSION_MODULE } from ".."
import ClientAssignment from "../models/client-assignment"
import CommissionAdjustment from "../models/commission-adjustment"
import CommissionEntry from "../models/commission-entry"
import CommissionPayout from "../models/commission-payout"
import FxRate from "../models/fx-rate"
import LinkClaim from "../models/link-claim"
import PeriodApproval from "../models/period-approval"
import RepInvite from "../models/rep-invite"
import RepReferral from "../models/rep-referral"
import SalesRep from "../models/sales-rep"
import SalesRepContract from "../models/sales-rep-contract"
import SalesCommissionModuleService from "../service"

jest.setTimeout(60 * 1000)

const entryFor = (salesRepId: string, type: "direct" | "level2") => ({
  sales_rep_id: salesRepId,
  type,
  order_id: "order_1",
  order_display_id: 1001,
  order_created_at: new Date("2026-10-10T10:00:00Z"),
  customer_id: "cus_1",
  client_name: "Green Office Kft.",
  client_assignment_id: "sca_1",
  currency_code: "eur",
  base_amount: 180,
  rate: 10,
  amount: 18,
  earned_at: new Date("2026-10-12T10:00:00Z"),
  period: "2026-10",
})

moduleIntegrationTestRunner<SalesCommissionModuleService>({
  moduleName: SALES_COMMISSION_MODULE,
  moduleModels: [
    SalesRep,
    SalesRepContract,
    ClientAssignment,
    RepReferral,
    CommissionEntry,
    CommissionAdjustment,
    CommissionPayout,
    PeriodApproval,
    FxRate,
    RepInvite,
    LinkClaim,
  ],
  resolve: "./src/modules/sales-commission",
  testSuite: ({ service }) => {
    const createRep = (email: string) =>
      service.createSalesReps({ name: "Peter Nagy", email })

    it("defaults commission months to Budapest time", () => {
      expect(service.getOptions().timezone).toBe("Europe/Budapest")
    })

    it("rejects a second rep with the same email", async () => {
      await createRep("peter@example.com")

      await expect(createRep("peter@example.com")).rejects.toThrow()
    })

    it("frees the email of a deleted rep", async () => {
      const rep = await createRep("peter@example.com")
      await service.softDeleteSalesReps(rep.id)

      await expect(createRep("peter@example.com")).resolves.toBeDefined()
    })

    it("links an auth identity to at most one rep", async () => {
      const first = await createRep("peter@example.com")
      const second = await createRep("anna@example.com")
      await service.updateSalesReps({ id: first.id, auth_identity_id: "authid_1" })

      await expect(
        service.updateSalesReps({ id: second.id, auth_identity_id: "authid_1" })
      ).rejects.toThrow()

      // Reps without portal access don't clash with each other
      await expect(createRep("gabor@example.com")).resolves.toBeDefined()
    })

    it("allows one open assignment per customer", async () => {
      const rep = await createRep("peter@example.com")
      const assign = () =>
        service.createClientAssignments({
          sales_rep_id: rep.id,
          customer_id: "cus_1",
          commission_rate: 10,
          starts_at: new Date(),
        })
      const first = await assign()

      await expect(assign()).rejects.toThrow()

      await service.updateClientAssignments({ id: first.id, ends_at: new Date() })
      await expect(assign()).resolves.toBeDefined()
    })

    it("allows one open referral per referred rep", async () => {
      const refer = () =>
        service.createRepReferrals({
          referrer_sales_rep_id: "srep_john",
          referred_sales_rep_id: "srep_peter",
          level2_rate: 5,
          starts_at: new Date(),
        })
      const first = await refer()

      await expect(refer()).rejects.toThrow()

      await service.updateRepReferrals({ id: first.id, ends_at: new Date() })
      await expect(refer()).resolves.toBeDefined()
    })

    describe("an invitation", () => {
      const invite = (overrides: Record<string, unknown> = {}) =>
        service.createRepInvites({
          recruiter_sales_rep_id: "srep_peter",
          email: "gabor@example.com",
          name: "Gabor Szabo",
          token_hash: `hash-${Math.random()}`,
          expires_at: new Date("2026-10-21T10:00:00Z"),
          ...overrides,
        })

      it("starts as invited", async () => {
        expect((await invite()).status).toBe("invited")
      })

      it("has a link that belongs to one invitation", async () => {
        await invite({ token_hash: "same", email: "a@example.com" })

        await expect(
          invite({ token_hash: "same", email: "b@example.com" })
        ).rejects.toThrow()
      })

      it("lets one email have one open invitation, whoever invited", async () => {
        await invite()

        await expect(invite({ recruiter_sales_rep_id: "srep_john" })).rejects.toThrow()
      })

      it("counts an application as open too", async () => {
        const first = await invite()
        await service.updateRepInvites({ id: first.id, status: "applied" })

        await expect(invite()).rejects.toThrow()
      })

      it.each(["declined", "canceled", "approved"] as const)(
        "frees the email once it was %s",
        async (status) => {
          const first = await invite()
          await service.updateRepInvites({ id: first.id, status })

          await expect(invite()).resolves.toBeDefined()
        }
      )

      it("keeps a different email apart", async () => {
        await invite()

        await expect(invite({ email: "eva@example.com" })).resolves.toBeDefined()
      })
    })

    describe("a client link", () => {
      const claim = (overrides: Record<string, unknown> = {}) => ({
        customer_id: "cus_1",
        code: "K7M2QXP9",
        sales_rep_id: "srep_peter",
        outcome: "credited" as const,
        client_name: "Green Office Kft.",
        client_email: "office@green.example",
        ...overrides,
      })

      it("gives each rep their own code, and reps without one don't clash", async () => {
        const first = await createRep("peter@example.com")
        const second = await createRep("anna@example.com")
        await service.updateSalesReps({ id: first.id, client_link_code: "K7M2QXP9" })

        await expect(
          service.updateSalesReps({ id: second.id, client_link_code: "K7M2QXP9" })
        ).rejects.toThrow()

        // A rep who has no code yet is no clash
        await expect(createRep("gabor@example.com")).resolves.toBeDefined()
        await expect(createRep("eva@example.com")).resolves.toBeDefined()
      })

      it("frees the code of a deleted rep", async () => {
        const first = await createRep("peter@example.com")
        await service.updateSalesReps({ id: first.id, client_link_code: "K7M2QXP9" })
        await service.softDeleteSalesReps(first.id)

        const second = await createRep("anna@example.com")
        await expect(
          service.updateSalesReps({ id: second.id, client_link_code: "K7M2QXP9" })
        ).resolves.toBeDefined()
      })

      it("keeps the standard client rate with its decimals, and none as none", async () => {
        const rep = await service.createSalesReps({
          name: "Peter Nagy",
          email: "peter@example.com",
          default_client_rate: 7.5,
          locale: "hu-HU",
        })
        const stored = await service.retrieveSalesRep(rep.id)

        expect(Number(stored.default_client_rate)).toBe(7.5)
        expect(stored.locale).toBe("hu-HU")
        expect((await createRep("anna@example.com")).default_client_rate).toBeNull()
      })

      it("records who made an assignment, the owner unless said otherwise", async () => {
        const rep = await createRep("peter@example.com")
        const byOwner = await service.createClientAssignments({
          sales_rep_id: rep.id,
          customer_id: "cus_1",
          commission_rate: 10,
          starts_at: new Date(),
        })
        const byLink = await service.createClientAssignments({
          sales_rep_id: rep.id,
          customer_id: "cus_2",
          commission_rate: 10,
          starts_at: new Date(),
          source: "link",
          link_code: "K7M2QXP9",
        })

        expect(byOwner.source).toBe("admin")
        expect(byOwner.link_code).toBeNull()
        expect(byLink.source).toBe("link")
        expect(byLink.link_code).toBe("K7M2QXP9")
      })

      it("answers for a client once, so one account is never linked twice", async () => {
        await service.createLinkClaims(claim())

        await expect(
          service.createLinkClaims(claim({ code: "ABCD2345", sales_rep_id: "srep_anna" }))
        ).rejects.toThrow()
        await expect(
          service.createLinkClaims(claim({ customer_id: "cus_2" }))
        ).resolves.toBeDefined()
      })

      it("keeps a claim for a code that no rep has, with nobody behind it", async () => {
        const created = await service.createLinkClaims(
          claim({ outcome: "unknown_code", sales_rep_id: null })
        )

        expect(created.sales_rep_id).toBeNull()
        expect(created.assignment_id).toBeNull()
        await expect(
          service.createLinkClaims(claim({ customer_id: "cus_9", outcome: "nonsense" }))
        ).rejects.toThrow()
      })
    })

    it("approves a month once", async () => {
      await service.createPeriodApprovals({ period: "2026-09", approved_at: new Date() })

      await expect(
        service.createPeriodApprovals({ period: "2026-09", approved_at: new Date() })
      ).rejects.toThrow()
      await expect(
        service.createPeriodApprovals({ period: "2026-10", approved_at: new Date() })
      ).resolves.toBeDefined()
    })

    it("keeps one exchange rate per currency pair and day", async () => {
      const rate = (overrides: Record<string, unknown> = {}) =>
        service.createFxRates({
          base_currency_code: "eur",
          quote_currency_code: "huf",
          rate_date: "2026-10-07",
          rate: 400,
          source: "manual",
          ...overrides,
        })
      await rate()

      await expect(rate({ rate: 401 })).rejects.toThrow()
      await expect(rate({ rate_date: "2026-10-08" })).resolves.toBeDefined()
      await expect(rate({ quote_currency_code: "usd" })).resolves.toBeDefined()
    })

    it("records an order's direct and Level 2 entries once each", async () => {
      const rep = await createRep("peter@example.com")
      await service.createCommissionEntries(entryFor(rep.id, "direct"))

      await expect(
        service.createCommissionEntries(entryFor(rep.id, "direct"))
      ).rejects.toThrow()
      await expect(
        service.createCommissionEntries(entryFor(rep.id, "level2"))
      ).resolves.toBeDefined()
    })
  },
})
