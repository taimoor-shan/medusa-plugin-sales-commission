import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { endOpenClientAssignmentStep } from "./steps/end-open-client-assignment"
import { resolveEffectiveFromStep } from "./steps/resolve-effective-from"

export type EndClientAssignmentWorkflowInput = {
  customer_id: string
  actor_id?: string | null
}

export const endClientAssignmentWorkflow = createWorkflow(
  "end-client-assignment",
  function (input: EndClientAssignmentWorkflowInput) {
    const endedAt = resolveEffectiveFromStep()

    const assignment = endOpenClientAssignmentStep(
      transform({ input, endedAt }, ({ input, endedAt }) => ({
        customer_id: input.customer_id,
        ended_at: endedAt,
        ended_by: input.actor_id ?? null,
        required: true,
      }))
    )

    return new WorkflowResponse(assignment)
  }
)
