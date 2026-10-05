import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"

export type EndOpenClientAssignmentStepInput = {
  customer_id: string
  ended_at: Date
  ended_by?: string | null
  /** Throw instead of doing nothing when the customer has no open assignment */
  required?: boolean
}

export const endOpenClientAssignmentStep = createStep(
  "end-open-client-assignment",
  async (input: EndOpenClientAssignmentStepInput, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    const [open] = await service.listClientAssignments(
      { customer_id: input.customer_id, ends_at: null },
      { take: 1 }
    )

    if (!open) {
      if (input.required) {
        throw new MedusaError(
          MedusaError.Types.NOT_FOUND,
          `Customer ${input.customer_id} has no current sales rep`
        )
      }
      return new StepResponse(null, null)
    }

    const ended = await service.updateClientAssignments({
      id: open.id,
      ends_at: input.ended_at,
      ended_by: input.ended_by ?? null,
    })

    return new StepResponse(ended, open.id)
  },
  async (assignmentId, { container }) => {
    if (!assignmentId) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.updateClientAssignments({
      id: assignmentId,
      ends_at: null,
      ended_by: null,
    })
  }
)
