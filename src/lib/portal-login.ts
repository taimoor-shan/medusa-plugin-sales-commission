export type ExistingLogin =
  /** Already this rep's login: reuse it as it is */
  | "linked"
  /** An admin user's login: reuse it, the admin keeps their password */
  | "admin"
  /** Linked to nobody: can be taken over once its old password is replaced */
  | "unclaimed"
  /** Another rep's login */
  | "other_rep"
  /** Linked to a customer account, or to anything else we don't know */
  | "in_use"

const isSet = (value: unknown) =>
  value !== null && value !== undefined && value !== ""

/**
 * What to do with a login (Medusa auth identity) that already exists for a
 * rep's email, judged by the account links in its `app_metadata`.
 *
 * Medusa keeps a login, password included, when it deletes the customer it
 * belonged to: it only sets `customer_id` to null. A registration that was
 * never finished leaves a login with no link at all. Nobody uses such a login,
 * so it can be taken over. Any link means its owner may still be using it.
 *
 * A login linked to a rep that has since been deleted (`linkedRepExists` false)
 * is linked to nobody: Medusa can't unset the link, so it stays in the metadata.
 */
export const classifyExistingLogin = (
  appMetadata: Record<string, unknown> | null | undefined,
  salesRepId: string,
  linkedRepExists = true
): ExistingLogin => {
  const links = { ...(appMetadata ?? {}) }

  if (isSet(links.sales_rep_id)) {
    if (links.sales_rep_id === salesRepId) {
      return "linked"
    }
    if (linkedRepExists) {
      return "other_rep"
    }
    delete links.sales_rep_id
  }
  if (isSet(links.user_id)) {
    return "admin"
  }

  return Object.values(links).some(isSet) ? "in_use" : "unclaimed"
}
