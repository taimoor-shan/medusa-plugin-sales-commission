import { moduleIntegrationTestRunner } from "@medusajs/test-utils"
import { asValue } from "@medusajs/framework/awilix"
import { MedusaContainer } from "@medusajs/framework/types"
import { createMedusaContainer } from "@medusajs/framework/utils"
import {
  applyCardUpdate,
  findLiveCard,
  listLiveCards,
  loadAdminCard,
  restoreCard,
} from "../../../utils/business-cards"
import { updateSalesRepCardWorkflow } from "../../../workflows/update-sales-rep-card"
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

    /** A rep with a live business card, unless the overrides say otherwise */
    const cardRep = (overrides: Record<string, unknown> = {}) =>
      service.createSalesReps({
        name: "Pirmin Troger",
        email: "pirmin@example.com",
        phone: "+3445089402",
        notes: "private note",
        payout_currency_code: "eur",
        card_enabled: true,
        card_slug: "pirmin-troger",
        card_region: "Sales Europe",
        ...overrides,
      })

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

    describe("business card columns", () => {
      it("starts off, with no address, title or region, and WhatsApp on", async () => {
        const rep = await createRep("peter@example.com")
        const stored = await service.retrieveSalesRep(rep.id)

        expect(stored.card_enabled).toBe(false)
        expect(stored.card_slug).toBeNull()
        expect(stored.card_title).toBeNull()
        expect(stored.card_region).toBeNull()
        expect(stored.card_whatsapp).toBe(true)
      })

      it("keeps what the admin sets", async () => {
        const rep = await service.createSalesReps({
          name: "Pirmin Troger",
          email: "pirmin@example.com",
          card_enabled: true,
          card_slug: "pirmin-troger",
          card_title: "Sales Director",
          card_region: "Sales Europe",
          card_whatsapp: false,
        })
        const stored = await service.retrieveSalesRep(rep.id)

        expect(stored.card_enabled).toBe(true)
        expect(stored.card_slug).toBe("pirmin-troger")
        expect(stored.card_title).toBe("Sales Director")
        expect(stored.card_region).toBe("Sales Europe")
        expect(stored.card_whatsapp).toBe(false)
      })

      it("gives each address to one rep, and reps without one don't clash", async () => {
        const first = await createRep("peter@example.com")
        const second = await createRep("anna@example.com")
        await service.updateSalesReps({ id: first.id, card_slug: "peter-nagy" })

        await expect(
          service.updateSalesReps({ id: second.id, card_slug: "peter-nagy" })
        ).rejects.toThrow()

        // A rep who has no address yet is no clash
        await expect(createRep("gabor@example.com")).resolves.toBeDefined()
        await expect(createRep("eva@example.com")).resolves.toBeDefined()
      })

      it("keeps the address of a card that is switched off, so a printed code is never handed on", async () => {
        const first = await createRep("peter@example.com")
        const second = await createRep("anna@example.com")
        await service.updateSalesReps({
          id: first.id,
          card_slug: "peter-nagy",
          card_enabled: false,
        })

        await expect(
          service.updateSalesReps({ id: second.id, card_slug: "peter-nagy" })
        ).rejects.toThrow()
      })

      it("frees the address of a deleted rep", async () => {
        const first = await createRep("peter@example.com")
        await service.updateSalesReps({ id: first.id, card_slug: "peter-nagy" })
        await service.softDeleteSalesReps(first.id)

        const second = await createRep("anna@example.com")
        await expect(
          service.updateSalesReps({ id: second.id, card_slug: "peter-nagy" })
        ).resolves.toBeDefined()
      })
    })

    describe("live cards", () => {
      it("finds a card by its address, in any case, as exactly six fields", async () => {
        await cardRep({ card_title: "Sales Director" })

        const card = await findLiveCard(service, "PIRMIN-TROGER")

        expect(card).toEqual({
          name: "Pirmin Troger",
          email: "pirmin@example.com",
          phone: "+3445089402",
          title: "Sales Director",
          region: "Sales Europe",
          whatsapp: true,
        })
        expect(Object.keys(card!).sort()).toEqual([
          "email",
          "name",
          "phone",
          "region",
          "title",
          "whatsapp",
        ])
      })

      it("gives a card without a title as null, so the shop shows its own line", async () => {
        await cardRep()

        expect((await findLiveCard(service, "pirmin-troger"))?.title).toBeNull()
      })

      it.each([
        ["a card that is switched off", { card_enabled: false }],
        ["a rep who is not active", { is_active: false }],
      ])("does not find %s", async (_label, overrides) => {
        await cardRep(overrides)

        expect(await findLiveCard(service, "pirmin-troger")).toBeNull()
      })

      it("does not find the card of a deleted rep", async () => {
        const rep = await cardRep()
        await service.softDeleteSalesReps(rep.id)

        expect(await findLiveCard(service, "pirmin-troger")).toBeNull()
      })

      it("does not find an address nobody has", async () => {
        await cardRep()

        expect(await findLiveCard(service, "martin-wolf")).toBeNull()
      })

      it.each<unknown>(["ab", "a.b", "pirmin/troger", "", null, 42])(
        "does not find %j, which is not an address",
        async (slug) => {
          await cardRep()

          expect(await findLiveCard(service, slug)).toBeNull()
        }
      )

      it("lists only live cards, three fields each, by name whatever the case", async () => {
        await cardRep({ name: "zoe", email: "zoe@example.com", card_slug: "zoe" })
        await cardRep({ name: "Anna", email: "anna@example.com", card_slug: "anna-b", card_region: null })
        await cardRep({ name: "Martin Wolf", email: "martin@example.com", card_slug: "martin-wolf" })
        // None of these is live
        await cardRep({ name: "Off", email: "off@example.com", card_slug: "off-card", card_enabled: false })
        await cardRep({ name: "Away", email: "away@example.com", card_slug: "away-rep", is_active: false })
        await cardRep({ name: "No address", email: "none@example.com", card_slug: null })
        const gone = await cardRep({ name: "Gone", email: "gone@example.com", card_slug: "gone-rep" })
        await service.softDeleteSalesReps(gone.id)

        const cards = await listLiveCards(service)

        expect(cards).toEqual([
          { slug: "anna-b", name: "Anna", region: null },
          { slug: "martin-wolf", name: "Martin Wolf", region: "Sales Europe" },
          { slug: "zoe", name: "zoe", region: "Sales Europe" },
        ])
        expect(Object.keys(cards[0]).sort()).toEqual(["name", "region", "slug"])
      })

      it("lists nothing when no card is live", async () => {
        await createRep("peter@example.com")
        await cardRep({ card_enabled: false })

        expect(await listLiveCards(service)).toEqual([])
      })

      it("lists every live card, not just a first page of them", async () => {
        for (let i = 1; i <= 17; i++) {
          const n = String(i).padStart(2, "0")
          await cardRep({ name: `Rep ${n}`, email: `rep${n}@example.com`, card_slug: `rep-${n}` })
        }

        const cards = await listLiveCards(service)

        expect(cards).toHaveLength(17)
        expect(cards[0].slug).toBe("rep-01")
        expect(cards[16].slug).toBe("rep-17")
      })
    })

    describe("card updates", () => {
      const storedCard = async (id: string) => {
        const rep = await service.retrieveSalesRep(id)

        return {
          enabled: rep.card_enabled,
          slug: rep.card_slug,
          title: rep.card_title,
          region: rep.card_region,
          whatsapp: rep.card_whatsapp,
        }
      }

      describe("switching a card on", () => {
        it("needs an address", async () => {
          const rep = await cardRep({ card_enabled: false, card_slug: null })

          await expect(
            applyCardUpdate(service, { id: rep.id, enabled: true })
          ).rejects.toMatchObject({ code: "address_invalid" })
          expect((await storedCard(rep.id)).enabled).toBe(false)
        })

        it("takes the address from the same save", async () => {
          const rep = await cardRep({ card_enabled: false, card_slug: null })

          await applyCardUpdate(service, {
            id: rep.id,
            enabled: true,
            slug: "pirmin-troger",
          })

          expect(await storedCard(rep.id)).toMatchObject({
            enabled: true,
            slug: "pirmin-troger",
          })
        })

        it("needs a phone with a country code, when the rep has a phone", async () => {
          const rep = await cardRep({ card_enabled: false, phone: "0664 1234567" })

          await expect(
            applyCardUpdate(service, { id: rep.id, enabled: true })
          ).rejects.toMatchObject({ code: "phone_not_international" })
          expect((await storedCard(rep.id)).enabled).toBe(false)
        })

        it.each([
          ["a phone with a country code", "+43 664 8241498"],
          ["no phone", null],
          ["a phone of only spaces", "   "],
        ])("goes through with %s", async (_label, phone) => {
          const rep = await cardRep({ card_enabled: false, phone })

          await applyCardUpdate(service, { id: rep.id, enabled: true })

          expect((await storedCard(rep.id)).enabled).toBe(true)
        })

        it("is the only moment the phone is checked: a card that is on takes other changes", async () => {
          const rep = await cardRep({ card_enabled: true, phone: "0664 1234567" })

          await applyCardUpdate(service, { id: rep.id, region: "Wien" })
          await applyCardUpdate(service, { id: rep.id, enabled: true, whatsapp: false })

          expect(await storedCard(rep.id)).toMatchObject({
            enabled: true,
            region: "Wien",
            whatsapp: false,
          })
        })
      })

      it("never stops a card being switched off, whatever is wrong with it", async () => {
        const rep = await cardRep({ card_enabled: true, card_slug: null, phone: "0664 1234567" })

        await applyCardUpdate(service, { id: rep.id, enabled: false })

        expect((await storedCard(rep.id)).enabled).toBe(false)
      })

      describe("the address", () => {
        it.each(["Pi.rmin", "pirmin troger", "pirmin--troger", "ab", "pirmin/troger"])(
          "refuses %j, which is not an address",
          async (slug) => {
            const rep = await cardRep({ card_slug: null })

            await expect(
              applyCardUpdate(service, { id: rep.id, slug })
            ).rejects.toMatchObject({ code: "address_invalid" })
            expect((await storedCard(rep.id)).slug).toBeNull()
          }
        )

        it("is saved in lowercase, and an empty one clears it", async () => {
          const rep = await cardRep({ card_slug: null })

          await applyCardUpdate(service, { id: rep.id, slug: " Pirmin-Troger " })
          expect((await storedCard(rep.id)).slug).toBe("pirmin-troger")

          await applyCardUpdate(service, { id: rep.id, slug: "" })
          expect((await storedCard(rep.id)).slug).toBeNull()

          await applyCardUpdate(service, { id: rep.id, slug: "pirmin-troger" })
          await applyCardUpdate(service, { id: rep.id, slug: null })
          expect((await storedCard(rep.id)).slug).toBeNull()
        })

        it("belongs to one rep: another rep's is refused, one's own saves again", async () => {
          const first = await cardRep()
          const second = await cardRep({ name: "Martin Wolf", email: "martin@example.com", card_slug: null })

          await expect(
            applyCardUpdate(service, { id: second.id, slug: "Pirmin-Troger" })
          ).rejects.toMatchObject({ code: "address_taken" })
          await expect(
            applyCardUpdate(service, { id: first.id, slug: "pirmin-troger" })
          ).resolves.toBeDefined()
        })

        it("is still held by a rep whose card is off", async () => {
          await cardRep({ card_enabled: false })
          const other = await cardRep({ name: "Martin Wolf", email: "martin@example.com", card_slug: null })

          await expect(
            applyCardUpdate(service, { id: other.id, slug: "pirmin-troger" })
          ).rejects.toMatchObject({ code: "address_taken" })
        })

        it("is free again once its rep is deleted", async () => {
          const first = await cardRep()
          await service.softDeleteSalesReps(first.id)
          const other = await cardRep({ name: "Martin Wolf", email: "martin@example.com", card_slug: null })

          await expect(
            applyCardUpdate(service, { id: other.id, slug: "pirmin-troger" })
          ).resolves.toBeDefined()
        })
      })

      it("tidies the region, and an empty one is none", async () => {
        const rep = await cardRep({ card_region: null })

        await applyCardUpdate(service, { id: rep.id, region: "  Tirol,  Österreich " })
        expect((await storedCard(rep.id)).region).toBe("Tirol, Österreich")

        await applyCardUpdate(service, { id: rep.id, region: "" })
        expect((await storedCard(rep.id)).region).toBeNull()
      })

      it("tidies the title, and an empty one is none", async () => {
        const rep = await cardRep()

        await applyCardUpdate(service, { id: rep.id, title: "  Sales   Director " })
        expect((await storedCard(rep.id)).title).toBe("Sales Director")

        await applyCardUpdate(service, { id: rep.id, title: "" })
        expect((await storedCard(rep.id)).title).toBeNull()

        await applyCardUpdate(service, { id: rep.id, title: "Sales Director" })
        await applyCardUpdate(service, { id: rep.id, title: null })
        expect((await storedCard(rep.id)).title).toBeNull()
      })

      it("changes only what it is given", async () => {
        const rep = await cardRep({
          card_title: "Sales Director",
          card_region: "Sales Europe",
          card_whatsapp: true,
        })

        await applyCardUpdate(service, { id: rep.id, whatsapp: false })

        expect(await storedCard(rep.id)).toEqual({
          enabled: true,
          slug: "pirmin-troger",
          title: "Sales Director",
          region: "Sales Europe",
          whatsapp: false,
        })
      })

      it("says what was there before, so it can be put back", async () => {
        const rep = await cardRep({
          card_enabled: false,
          card_title: "Sales Director",
          card_region: "Sales Europe",
        })

        const before = await applyCardUpdate(service, {
          id: rep.id,
          enabled: true,
          slug: "pirmin-t",
          title: "Head of Sales",
          region: "Wien",
          whatsapp: false,
        })

        expect(before).toEqual({
          id: rep.id,
          card_enabled: false,
          card_slug: "pirmin-troger",
          card_title: "Sales Director",
          card_region: "Sales Europe",
          card_whatsapp: true,
        })
        expect(await storedCard(rep.id)).toEqual({
          enabled: true,
          slug: "pirmin-t",
          title: "Head of Sales",
          region: "Wien",
          whatsapp: false,
        })

        await restoreCard(service, before)

        expect(await storedCard(rep.id)).toEqual({
          enabled: false,
          slug: "pirmin-troger",
          title: "Sales Director",
          region: "Sales Europe",
          whatsapp: true,
        })
      })

      it("does not know a rep that isn't there", async () => {
        await expect(
          applyCardUpdate(service, { id: "srep_missing", whatsapp: false })
        ).rejects.toThrow()
      })

      describe("as a workflow", () => {
        const container = () => {
          const scope = createMedusaContainer()
          scope.register(SALES_COMMISSION_MODULE, asValue(service))

          return scope as unknown as MedusaContainer
        }

        it("saves the card through the module", async () => {
          const rep = await cardRep({ card_enabled: false, card_slug: null })

          await updateSalesRepCardWorkflow(container()).run({
            input: {
              id: rep.id,
              enabled: true,
              slug: "Pirmin-Troger",
              title: "Sales Director",
              region: "Sales Europe",
            },
          })

          expect(await storedCard(rep.id)).toMatchObject({
            enabled: true,
            slug: "pirmin-troger",
            title: "Sales Director",
            region: "Sales Europe",
          })
        })

        it("refuses with the reason, leaving the card as it was", async () => {
          const rep = await cardRep({ card_enabled: false, card_slug: null })

          await expect(
            updateSalesRepCardWorkflow(container()).run({
              input: { id: rep.id, enabled: true },
            })
          ).rejects.toMatchObject({ code: "address_invalid" })
          expect((await storedCard(rep.id)).enabled).toBe(false)
        })
      })
    })

    describe("the card in the admin", () => {
      /** The module as the plugin's options would set it up, with or without the shop's address */
      const container = (storefront_url: string | undefined = "https://shop.example/") => {
        const configured = Object.assign(Object.create(service), {
          getOptions: () => ({ timezone: "Europe/Budapest", storefront_url }),
        })

        return { resolve: () => configured } as unknown as MedusaContainer
      }

      it("shows a live card with its address on the shop", async () => {
        const rep = await cardRep({ card_whatsapp: false, card_title: "Sales Director" })

        expect(await loadAdminCard(container(), rep.id)).toEqual({
          enabled: true,
          slug: "pirmin-troger",
          title: "Sales Director",
          region: "Sales Europe",
          whatsapp: false,
          url: "https://shop.example/team/pirmin-troger",
          live: true,
          reason: null,
        })
      })

      it.each([
        ["off", { card_enabled: false }, "https://shop.example/team/pirmin-troger"],
        ["rep_inactive", { is_active: false }, "https://shop.example/team/pirmin-troger"],
        ["no_address", { card_slug: null }, null],
      ])("says why a card is not live: %s", async (reason, overrides, url) => {
        const rep = await cardRep(overrides)

        expect(await loadAdminCard(container(), rep.id)).toMatchObject({
          live: false,
          reason,
          url,
        })
      })

      it("has no address on the shop when none is set up", async () => {
        const rep = await cardRep()

        expect((await loadAdminCard(container(""), rep.id)).url).toBeNull()
      })

      it("does not know a rep that isn't there", async () => {
        await expect(loadAdminCard(container(), "srep_missing")).rejects.toThrow()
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
