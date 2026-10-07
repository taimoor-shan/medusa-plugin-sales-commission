import {
  ContainerRegistrationKeys,
  MathBN,
  MedusaError,
} from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"

export type ValidateClientAssignmentStepInput = {
  customer_id: string
  sales_rep_id: string
  commission_rate: number
}

export const validateClientAssignmentStep = createStep(
  "validate-client-assignment",
  async (input: ValidateClientAssignmentStepInput, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const {
      data: [customer],
    } = await query.graph({
      entity: "customer",
      fields: ["id", "email"],
      filters: { id: input.customer_id },
    })
    if (!customer) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Customer ${input.customer_id} was not found`
      )
    }

    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    const salesRep = await service.retrieveSalesRep(input.sales_rep_id)
    if (!salesRep.is_active) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Sales rep ${salesRep.name} is inactive and can't take new clients`
      )
    }

    // A rep earning commission on their own purchases isn't selling anything
    if (
      customer.email &&
      customer.email.trim().toLowerCase() === salesRep.email.trim().toLowerCase()
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `${salesRep.name} can't be assigned their own customer account`
      )
    }

    if (input.commission_rate < 0 || input.commission_rate > 100) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Commission rate must be between 0 and 100 percent"
      )
    }

    const [open] = await service.listClientAssignments(
      { customer_id: input.customer_id, ends_at: null },
      { take: 1 }
    )
    if (
      open &&
      open.sales_rep_id === input.sales_rep_id &&
      MathBN.eq(open.commission_rate, input.commission_rate)
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "The customer already has this sales rep at this rate"
      )
    }

    return new StepResponse(open ?? null)
  }
)
