import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { endRepReferralWorkflow } from "../../../../../workflows/end-rep-referral"
import { setRepReferralWorkflow } from "../../../../../workflows/set-rep-referral"
import { AdminSetRepReferralType } from "../../validators"

/** Set or replace who referred this rep, with the Level 2 rate. */
export async function POST(
  req: AuthenticatedMedusaRequest<AdminSetRepReferralType>,
  res: MedusaResponse
) {
  const { result } = await setRepReferralWorkflow(req.scope).run({
    input: {
      ...req.validatedBody,
      referred_sales_rep_id: req.params.id,
      actor_id: req.auth_context.actor_id,
    },
  })

  res.json({ referral: result })
}

export async function DELETE(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const { result } = await endRepReferralWorkflow(req.scope).run({
    input: {
      referred_sales_rep_id: req.params.id,
      actor_id: req.auth_context.actor_id,
    },
  })

  res.json({ referral: result })
}
