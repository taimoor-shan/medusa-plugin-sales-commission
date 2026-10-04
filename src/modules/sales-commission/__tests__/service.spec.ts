import { moduleIntegrationTestRunner } from "@medusajs/test-utils"
import { SALES_COMMISSION_MODULE } from ".."
import ClientAssignment from "../models/client-assignment"
import CommissionAdjustment from "../models/commission-adjustment"
import CommissionEntry from "../models/commission-entry"
import CommissionPayout from "../models/commission-payout"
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
