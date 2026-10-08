import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { REP_DELETE_BLOCKED, repDeletionMessage } from "../../lib/rep-deletion"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"
import { loadRepDeletionBlockers } from "../../utils/rep-deletion"

/**
 * Stops the deletion of a rep that has money on record, current clients or
 * recruits, or whose recruits wait for a decision. Says everything that is in
 * the way, not just the first thing.
 */
export const validateRepDeletionStep = createStep(
  "validate-rep-deletion",
  async (input: { id: string }, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )

    const [rep] = await service.listSalesReps(
      { id: input.id },
      { take: 1, select: ["id"] }
    )
    if (!rep) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Sales rep ${input.id} was not found`
      )
    }

    const blockers = await loadRepDeletionBlockers(container, input.id)
    if (blockers.length) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        repDeletionMessage(blockers),
        REP_DELETE_BLOCKED
      )
    }

    return new StepResponse(null)
  }
)
