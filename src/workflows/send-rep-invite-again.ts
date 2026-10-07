import { emitEventStep } from "@medusajs/medusa/core-flows"
import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { SalesCommissionEvents } from "../events"
import { inviteSentEvent } from "./create-rep-invite"
import {
  sendRepInviteAgainStep,
  SendRepInviteAgainStepInput,
} from "./steps/send-rep-invite-again"

/** Emails an unanswered invite again with a new link; the old link stops working. */
export const sendRepInviteAgainWorkflow = createWorkflow(
  "send-rep-invite-again",
  function (input: SendRepInviteAgainStepInput) {
    const sent = sendRepInviteAgainStep(input)

    emitEventStep({
      eventName: SalesCommissionEvents.INVITE_SENT,
      data: transform({ sent }, ({ sent }) => inviteSentEvent(sent)),
    })

    return new WorkflowResponse(transform({ sent }, ({ sent }) => sent.invite))
  }
)
