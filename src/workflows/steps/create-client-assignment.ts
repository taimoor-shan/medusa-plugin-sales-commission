import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"

export type CreateClientAssignmentStepInput = {
  customer_id: string
  sales_rep_id: string
  commission_rate: number
  starts_at: Date
  created_by?: string | null
  source?: "admin" | "link"
  link_code?: string | null
}

export const createClientAssignmentStep = createStep(
  "create-client-assignment",
  async (input: CreateClientAssignmentStepInput, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    const assignment = await service.createClientAssignments({
      ...input,
      created_by: input.created_by ?? null,
      source: input.source ?? "admin",
      link_code: input.link_code ?? null,
    })

    return new StepResponse(assignment, assignment.id)
  },
  async (assignmentId, { container }) => {
    if (!assignmentId) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.deleteClientAssignments(assignmentId)
  }
)
