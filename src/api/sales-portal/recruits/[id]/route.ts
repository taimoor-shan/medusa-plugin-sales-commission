import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { cancelRepInviteWorkflow } from "../../../../workflows/cancel-rep-invite"
import { portalRep } from "../../middlewares"

/** Withdraws an invitation nobody has answered yet; its link stops working. */
export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  await cancelRepInviteWorkflow(req.scope).run({
    input: {
      invite_id: req.params.id,
      recruiter_sales_rep_id: portalRep(req).id,
    },
  })

  res.json({ id: req.params.id, object: "recruit", deleted: true })
}
