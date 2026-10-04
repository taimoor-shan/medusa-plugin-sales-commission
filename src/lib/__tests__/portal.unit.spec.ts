import { portalLinks } from "../portal"

describe("portalLinks", () => {
  it("points to the portal's login and to forgot-password with the email filled in", () => {
    expect(portalLinks("https://infinytree.com/sales-portal", "peter@example.com")).toEqual({
      login_url: "https://infinytree.com/sales-portal/login",
      forgot_password_url:
        "https://infinytree.com/sales-portal/forgot-password?email=peter%40example.com",
    })
  })

  it("ignores trailing slashes and escapes the email", () => {
    expect(portalLinks("https://infinytree.com/sales-portal//", "peter+test@example.com")).toEqual({
      login_url: "https://infinytree.com/sales-portal/login",
      forgot_password_url:
        "https://infinytree.com/sales-portal/forgot-password?email=peter%2Btest%40example.com",
    })
  })

  it("returns no links when the portal URL isn't configured", () => {
    expect(portalLinks(undefined, "peter@example.com")).toEqual({
      login_url: null,
      forgot_password_url: null,
    })
    expect(portalLinks("", "peter@example.com")).toEqual({
      login_url: null,
      forgot_password_url: null,
    })
  })
})
