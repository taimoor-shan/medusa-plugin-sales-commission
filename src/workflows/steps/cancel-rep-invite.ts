import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { RECRUITING_ERRORS as CODES } from "../../lib/recruiting-errors"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"

/**
 * Withdraws an invite nobody has answered, so its link stops working. Only the
 * rep who invited can. Once the candidate has applied it is the owner's call.
 */
export const cancelRepInviteStep = createStep(
  "cancel-rep-invite",
  async (
    input: { invite_id: string; recruiter_sales_rep_id: string },
    { container }
  ) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )

    const [invite] = await service.listRepInvites(
      { id: input.invite_id, recruiter_sales_rep_id: input.recruiter_sales_rep_id },
      { take: 1 }
    )
    if (!invite) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Invitation not found")
    }
    if (invite.status !== "invited") {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        invite.status === "applied"
          ? "This person has already applied, so the owner decides now"
          : "Only an invitation that hasn't been answered can be canceled",
        invite.status === "applied" ? CODES.INVITE_APPLIED : CODES.INVITE_NOT_PENDING
      )
    }

    const canceled = await service.updateRepInvites({
      id: invite.id,
      status: "canceled",
      decided_by: input.recruiter_sales_rep_id,
      decided_at: new Date(),
      decision_reason: "Canceled by the recruiter",
    })

    return new StepResponse(canceled, invite.id)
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
      status: "invited",
      decided_by: null,
      decided_at: null,
      decision_reason: null,
    })
  }
)
