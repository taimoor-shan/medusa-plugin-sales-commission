import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"

export type MarkApplicationDecidedStepInput = {
  invite_id: string
  decision: "approved" | "declined"
  decided_by?: string | null
  reason?: string | null
  /** The rep created, for an approval */
  sales_rep_id?: string | null
}

/** Records the owner's decision. Fails if someone else decided first. */
export const markApplicationDecidedStep = createStep(
  "mark-application-decided",
  async (input: MarkApplicationDecidedStepInput, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )

    const invite = await service.retrieveRepInvite(input.invite_id)
    if (invite.status !== "applied") {
      throw new MedusaError(
        // Not CONFLICT: Medusa answers that with a canned retry message and drops ours
        MedusaError.Types.INVALID_DATA,
        `This application was already ${invite.status}`
      )
    }

    const updated = await service.updateRepInvites({
      id: invite.id,
      status: input.decision,
      decided_by: input.decided_by ?? null,
      decided_at: new Date(),
      decision_reason: input.reason?.trim() || null,
      sales_rep_id: input.sales_rep_id ?? null,
    })

    return new StepResponse(updated, invite.id)
  },
  async (inviteId, { container }) => {
    if (!inviteId) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.updateRepInvites({
      id: inviteId,
      status: "applied",
      decided_by: null,
      decided_at: null,
      decision_reason: null,
      sales_rep_id: null,
    })
  }
)
