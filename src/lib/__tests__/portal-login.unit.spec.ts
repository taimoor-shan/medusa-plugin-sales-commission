import { classifyExistingLogin } from "../portal-login"

const REP = "srep_1"

describe("classifyExistingLogin", () => {
  describe("a login linked to nobody can be taken over", () => {
    it.each([
      ["no metadata at all", undefined],
      ["null metadata", null],
      ["empty metadata", {}],
      ["what Medusa leaves when it deletes a customer", { customer_id: null }],
      ["an empty link", { customer_id: "" }],
      ["links that were all cleared", { customer_id: null, user_id: null, sales_rep_id: null }],
    ])("%s", (_name, metadata) => {
      expect(classifyExistingLogin(metadata, REP)).toBe("unclaimed")
    })
  })

  describe("a login linked to an account is left alone", () => {
    it("refuses a customer's login", () => {
      expect(classifyExistingLogin({ customer_id: "cus_1" }, REP)).toBe("in_use")
    })

    it("refuses a login linked to an actor type it doesn't know", () => {
      expect(classifyExistingLogin({ vendor_id: "ven_1" }, REP)).toBe("in_use")
      expect(classifyExistingLogin({ customer_id: null, vendor_id: "ven_1" }, REP)).toBe("in_use")
    })

    it("refuses another rep's login, even when a customer link is gone", () => {
      expect(classifyExistingLogin({ sales_rep_id: "srep_2" }, REP)).toBe("other_rep")
      expect(classifyExistingLogin({ customer_id: null, sales_rep_id: "srep_2" }, REP)).toBe("other_rep")
    })
  })

  describe("a login linked to a rep that was deleted", () => {
    it("is linked to nobody, so it can be taken over", () => {
      expect(classifyExistingLogin({ sales_rep_id: "srep_2" }, REP, false)).toBe("unclaimed")
      expect(
        classifyExistingLogin({ customer_id: null, sales_rep_id: "srep_2" }, REP, false)
      ).toBe("unclaimed")
    })

    it("is still refused when it is linked to something else too", () => {
      expect(
        classifyExistingLogin({ customer_id: "cus_1", sales_rep_id: "srep_2" }, REP, false)
      ).toBe("in_use")
    })

    it("keeps recognising the rep's own login and an admin's", () => {
      expect(classifyExistingLogin({ sales_rep_id: REP }, REP, false)).toBe("linked")
      expect(classifyExistingLogin({ user_id: "user_1", sales_rep_id: "srep_2" }, REP, false)).toBe("admin")
    })

    it("leaves a login linked to a rep that still exists alone", () => {
      expect(classifyExistingLogin({ sales_rep_id: "srep_2" }, REP, true)).toBe("other_rep")
    })
  })

  describe("a login that is already trusted is reused", () => {
    it("reuses the rep's own login", () => {
      expect(classifyExistingLogin({ sales_rep_id: REP }, REP)).toBe("linked")
      expect(classifyExistingLogin({ customer_id: "cus_1", sales_rep_id: REP }, REP)).toBe("linked")
    })

    it("reuses an admin user's login", () => {
      expect(classifyExistingLogin({ user_id: "user_1" }, REP)).toBe("admin")
      expect(classifyExistingLogin({ user_id: "user_1", customer_id: "cus_1" }, REP)).toBe("admin")
    })
  })
})
