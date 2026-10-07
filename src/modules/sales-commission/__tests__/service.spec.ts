import { moduleIntegrationTestRunner } from "@medusajs/test-utils"
import { SALES_COMMISSION_MODULE } from ".."
import ClientAssignment from "../models/client-assignment"
import CommissionAdjustment from "../models/commission-adjustment"
import CommissionEntry from "../models/commission-entry"
import CommissionPayout from "../models/commission-payout"
import FxRate from "../models/fx-rate"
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
