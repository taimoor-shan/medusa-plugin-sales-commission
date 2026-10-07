import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { SALES_COMMISSION_MODULE } from "../../../../modules/sales-commission"
import SalesCommissionModuleService from "../../../../modules/sales-commission/service"
import { adminApplicationView } from "../../../../utils/applications"
import { AdminListApplicationsType } from "./validators"

const STATUSES = ["invited", "applied", "approved", "declined", "canceled"] as const

/**
 * The applications to review, newest first (`status`: what to list; waiting
 * for the owner by default), and how many there are in each status.
 */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const service: SalesCommissionModuleService = req.scope.resolve(
    SALES_COMMISSION_MODULE
  )
  const { status, limit, offset } = req.validatedQuery as AdminListApplicationsType

  const [[invites, count], ...counted] = await Promise.all([
    service.listAndCountRepInvites(status === "all" ? {} : { status }, {
      take: limit,
      skip: offset,
      order: { created_at: "DESC" },
    }),
    ...STATUSES.map((s) =>
      service.listAndCountRepInvites({ status: s }, { take: 1, select: ["id"] })
    ),
  ])

  const recruiterIds = [...new Set(invites.map((i) => i.recruiter_sales_rep_id))]
  const recruiters = recruiterIds.length
    ? await service.listSalesReps(
        { id: recruiterIds },
        { select: ["id", "name"] }
      )
    : []
  const recruiterById = new Map(recruiters.map((rep) => [rep.id, rep]))

  res.json({
    applications: invites.map((invite) =>
      adminApplicationView(invite, recruiterById.get(invite.recruiter_sales_rep_id))
    ),
    count,
    limit,
    offset,
    counts: Object.fromEntries(
      STATUSES.map((s, index) => [s, counted[index][1]])
    ),
  })
}
