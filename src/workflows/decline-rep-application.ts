import { emitEventStep } from "@medusajs/medusa/core-flows"
import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { SalesCommissionEvents } from "../events"
import { markApplicationDecidedStep } from "./steps/mark-application-decided"
import { validateRepApplicationStep } from "./steps/validate-rep-application"

export type DeclineRepApplicationWorkflowInput = {
  invite_id: string
  reason: string
  actor_id?: string | null
}

/**
 * The owner turns an application down. The reason stays with the owner: the
 * candidate and the recruiter are told the outcome, not why.
 */
export const declineRepApplicationWorkflow = createWorkflow(
  "decline-rep-application",
  function (input: DeclineRepApplicationWorkflowInput) {
    const application = validateRepApplicationStep(
      transform({ input }, ({ input }) => ({ invite_id: input.invite_id }))
    )

    const invite = markApplicationDecidedStep(
      transform({ input }, ({ input }) => ({
        invite_id: input.invite_id,
        decision: "declined" as const,
        decided_by: input.actor_id ?? null,
        reason: input.reason,
      }))
    )

    emitEventStep({
      eventName: SalesCommissionEvents.APPLICATION_DECLINED,
      data: transform({ application }, ({ application }) => ({
        invite_id: application.invite.id,
        name: application.invite.applicant_name ?? application.invite.name,
        email: application.invite.email,
        recruiter: {
          name: application.recruiter.name,
          email: application.recruiter.email,
        },
        locale: application.invite.locale ?? null,
      })),
    })

    return new WorkflowResponse(invite)
  }
)
