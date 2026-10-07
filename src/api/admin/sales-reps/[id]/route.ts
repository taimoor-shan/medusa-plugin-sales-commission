import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import { updateSalesRepWorkflow } from "../../../../workflows/update-sales-rep"
import { SALES_REP_FIELDS } from "../query-config"
import { AdminUpdateSalesRepType } from "../validators"

const REFERRAL_FIELDS = [
  "id",
  "referrer_sales_rep_id",
  "referred_sales_rep_id",
  "level2_rate",
  "starts_at",
  "ends_at",
  "expires_at",
  "created_by",
]

/**
 * The rep, whether they have portal access (`portal`), who referred them
 * (`referral`, with the Level 2 rate the referrer earns on this rep's clients)
 * and the reps they referred (`referred_reps`).
 */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const id = req.params.id

  const {
    data: [salesRepWithLogin],
  } = await query.graph({
    entity: "sales_rep",
    fields: [...SALES_REP_FIELDS, "auth_identity_id"],
    filters: { id },
  })

  if (!salesRepWithLogin) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Sales rep ${id} was not found`
    )
  }
  // Which login belongs to the rep stays inside the plugin
  const { auth_identity_id, ...salesRep } = salesRepWithLogin

  const [{ data: upline }, { data: downline }] = await Promise.all([
    query.graph({
      entity: "rep_referral",
      fields: REFERRAL_FIELDS,
      filters: { referred_sales_rep_id: id, ends_at: null },
    }),
    query.graph({
      entity: "rep_referral",
      fields: REFERRAL_FIELDS,
      filters: { referrer_sales_rep_id: id, ends_at: null },
    }),
  ])

  const relatedIds = [
    ...upline.map((r) => r.referrer_sales_rep_id),
    ...downline.map((r) => r.referred_sales_rep_id),
  ]
  const { data: relatedReps } = relatedIds.length
    ? await query.graph({
        entity: "sales_rep",
        fields: ["id", "name", "email", "is_active"],
        filters: { id: relatedIds },
      })
    : { data: [] }
  const repById = new Map(relatedReps.map((rep) => [rep.id, rep]))

  res.json({
    sales_rep: salesRep,
    portal: { status: auth_identity_id ? "active" : "none" },
    referral: upline[0]
      ? { ...upline[0], referrer: repById.get(upline[0].referrer_sales_rep_id) }
      : null,
    referred_reps: downline.map((referral) => ({
      ...referral,
      referred: repById.get(referral.referred_sales_rep_id),
    })),
  })
}

export async function POST(
  req: AuthenticatedMedusaRequest<AdminUpdateSalesRepType>,
  res: MedusaResponse
) {
  const { result } = await updateSalesRepWorkflow(req.scope).run({
    input: { id: req.params.id, ...req.validatedBody },
  })

  res.json({ sales_rep: result })
}
