import { emitEventStep } from "@medusajs/medusa/core-flows"
import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { SalesCommissionEvents } from "../events"
import {
  submitRepApplicationStep,
  SubmitRepApplicationStepInput,
} from "./steps/submit-rep-application"

/**
 * A candidate applies through their invite link. The owner is told there is
 * an application to review; the rest waits for the owner.
 */
export const submitRepApplicationWorkflow = createWorkflow(
  "submit-rep-application",
  function (input: SubmitRepApplicationStepInput) {
    const submitted = submitRepApplicationStep(input)

    emitEventStep({
      eventName: SalesCommissionEvents.APPLICATION_RECEIVED,
      data: transform({ submitted }, ({ submitted }) => ({
        invite_id: submitted.invite.id,
        applicant_name: submitted.invite.applicant_name!,
        email: submitted.invite.email,
        phone: submitted.invite.applicant_phone ?? null,
        company: submitted.invite.applicant_company ?? null,
        requested_currency_code: submitted.invite.requested_currency_code ?? null,
        recruiter_name: submitted.recruiter_name,
        locale: submitted.invite.locale ?? null,
      })),
    })

    return new WorkflowResponse(
      transform({ submitted }, ({ submitted }) => ({
        id: submitted.invite.id,
        status: submitted.invite.status,
      }))
    )
  }
)
