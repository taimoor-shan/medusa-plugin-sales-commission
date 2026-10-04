import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MathBN } from "@medusajs/framework/utils"
import { StatementLine } from "../../lib/report"

export const toNumber = (value: unknown): number =>
  MathBN.convert(value as number).toNumber()

/** A customer's name for a rep: the company, else the person's name. */
export const clientDisplayName = (customer?: {
  company_name?: string | null
  first_name?: string | null
  last_name?: string | null
}): string =>
  customer?.company_name?.trim() ||
  [customer?.first_name, customer?.last_name].filter(Boolean).join(" ").trim() ||
  "Client"

/** Names of the reps behind a statement's Level 2 lines. */
export const referredRepNames = async (
  container: MedusaContainer,
  lines: StatementLine[]
): Promise<Map<string, string>> => {
  const repIds = [
    ...new Set(
      lines
        .map((line) => line.source_sales_rep_id)
        .filter((id): id is string => !!id)
    ),
  ]
  if (!repIds.length) {
    return new Map()
  }

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: reps } = await query.graph({
    entity: "sales_rep",
    fields: ["id", "name"],
    filters: { id: repIds },
  })

  return new Map(reps.map((rep) => [rep.id, rep.name]))
}
