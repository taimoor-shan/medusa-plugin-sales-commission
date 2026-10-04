import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { portalClients } from "../../../lib/portal-view"
import { statementLines } from "../../../lib/report"
import { loadPeriodActivity } from "../../../utils/period-activity"
import { requestedPeriod } from "../../admin/sales-commission/helpers"
import { clientDisplayName, toNumber } from "../helpers"
import { portalRep } from "../middlewares"

/** The rep's clients by company name, with the month's turnover and commission. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const rep = portalRep(req)
  const { period } = requestedPeriod(req)
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const [{ data: assignments }, activity] = await Promise.all([
    query.graph({
      entity: "client_assignment",
      fields: [
        "customer_id",
        "commission_rate",
        "starts_at",
        "customer.company_name",
        "customer.first_name",
        "customer.last_name",
      ],
      filters: { sales_rep_id: rep.id, ends_at: null },
    }),
    loadPeriodActivity(req.scope, { period, salesRepId: rep.id }),
  ])

  res.json({
    period,
    clients: portalClients({
      assignments: assignments.map((assignment) => ({
        customer_id: assignment.customer_id,
        client_name: clientDisplayName(assignment.customer),
        commission_rate: toNumber(assignment.commission_rate),
        starts_at: new Date(assignment.starts_at),
      })),
      lines: statementLines({ period, ...activity }),
    }),
  })
}
