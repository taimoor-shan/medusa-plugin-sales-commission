import { emitEventStep } from "@medusajs/medusa/core-flows"
import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { InviteSentEvent, SalesCommissionEvents } from "../events"
import {
  createRepInviteStep,
  CreateRepInviteStepInput,
} from "./steps/create-rep-invite"

/** What the candidate's email needs, from a step that made or renewed an invite. */
export const inviteSentEvent = (sent: {
  invite: {
    id: string
    email: string
    name: string
    expires_at: Date | string
    locale: string | null
  }
  token: string
  recruiter_name: string
}): InviteSentEvent => ({
  invite_id: sent.invite.id,
  email: sent.invite.email,
  name: sent.invite.name,
  token: sent.token,
  expires_at: new Date(sent.invite.expires_at).toISOString(),
  recruiter_name: sent.recruiter_name,
  locale: sent.invite.locale,
})

/**
 * A rep invites someone to join. The candidate is emailed a personal link;
 * nothing is created for them until they apply and the owner approves. The
 * link token is in the event only, never in the result.
 */
export const createRepInviteWorkflow = createWorkflow(
  "create-rep-invite",
  function (input: CreateRepInviteStepInput) {
    const sent = createRepInviteStep(input)

    emitEventStep({
      eventName: SalesCommissionEvents.INVITE_SENT,
      data: transform({ sent }, ({ sent }) => inviteSentEvent(sent)),
    })

    return new WorkflowResponse(transform({ sent }, ({ sent }) => sent.invite))
  }
)
