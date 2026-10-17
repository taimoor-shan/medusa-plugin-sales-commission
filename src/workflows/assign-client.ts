import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { createClientAssignmentStep } from "./steps/create-client-assignment"
import { endOpenClientAssignmentStep } from "./steps/end-open-client-assignment"
import { resolveEffectiveFromStep } from "./steps/resolve-effective-from"
import { validateClientAssignmentStep } from "./steps/validate-client-assignment"

export type AssignClientWorkflowInput = {
  customer_id: string
  sales_rep_id: string
  commission_rate: number
  actor_id?: string | null
  /** "link" for a new client who followed a rep's client link; the owner's own assignments are "admin" */
  source?: "admin" | "link"
  /** The code of the link followed, with `source` "link" */
  link_code?: string | null
}

/**
 * Assigns a customer to a rep, moves them to another rep, or changes their
 * rate, from the start of today (Budapest). The open assignment ends at the
 * same instant the new one starts, so every order falls in exactly one
 * assignment.
 */
export const assignClientWorkflow = createWorkflow(
  "assign-client",
  function (input: AssignClientWorkflowInput) {
    validateClientAssignmentStep(input)

    const now = resolveEffectiveFromStep()

    endOpenClientAssignmentStep(
      transform({ input, now }, ({ input, now }) => ({
        customer_id: input.customer_id,
        ended_at: now,
        ended_by: input.actor_id ?? null,
      }))
    )

    const assignment = createClientAssignmentStep(
      transform({ input, now }, ({ input, now }) => ({
        customer_id: input.customer_id,
        sales_rep_id: input.sales_rep_id,
        commission_rate: input.commission_rate,
        starts_at: now,
        created_by: input.actor_id ?? null,
        source: input.source ?? "admin",
        link_code: input.link_code ?? null,
      }))
    )

    return new WorkflowResponse(assignment)
  }
)
