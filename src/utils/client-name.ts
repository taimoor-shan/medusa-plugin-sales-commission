/** Company name, else the person's name, else the email. */
export const orderClientName = (order: {
  email?: string | null
  customer?: {
    email?: string | null
    company_name?: string | null
    first_name?: string | null
    last_name?: string | null
  } | null
}): string =>
  order.customer?.company_name?.trim() ||
  [order.customer?.first_name, order.customer?.last_name]
    .filter(Boolean)
    .join(" ")
    .trim() ||
  order.customer?.email ||
  order.email ||
  ""
