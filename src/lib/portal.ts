/**
 * The links an admin passes on to a rep with portal access. The rep sets a
 * first password through Medusa's own forgot-password flow, so the second
 * link opens it with their email filled in.
 */
export const portalLinks = (
  portalUrl: string | undefined,
  email: string
): { login_url: string | null; forgot_password_url: string | null } => {
  if (!portalUrl) {
    return { login_url: null, forgot_password_url: null }
  }
  const base = portalUrl.replace(/\/+$/, "")

  return {
    login_url: `${base}/login`,
    forgot_password_url: `${base}/forgot-password?email=${encodeURIComponent(email)}`,
  }
}
