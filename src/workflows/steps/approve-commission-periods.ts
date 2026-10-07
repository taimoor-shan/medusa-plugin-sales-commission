import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  approvalError,
  latestApproved,
  monthsToApprove,
} from "../../lib/approval"
import { isPeriod, toPeriod } from "../../lib/period"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"
import { firstActivityPeriod } from "../../utils/period-status"

export type ApproveCommissionPeriodsStepInput = {
  /** Approve every month up to and including this one */
  through: string
  approved_by?: string | null
}

const invalid = (message: string) =>
  new MedusaError(MedusaError.Types.INVALID_DATA, message)

/**
 * Approves the months after the last approved one, up to `through`. From then
 * on what they earned is payable.
 */
export const approveCommissionPeriodsStep = createStep(
  "approve-commission-periods",
  async (input: ApproveCommissionPeriodsStepInput, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    if (!isPeriod(input.through)) {
      throw invalid(`${input.through} is not a month (YYYY-MM)`)
    }

    const approvals = await service.listPeriodApprovals({}, { select: ["period"] })
    const approvedThrough = latestApproved(approvals.map((row) => row.period))
    const error = approvalError({
      through: input.through,
      approvedThrough,
      currentPeriod: toPeriod(new Date(), service.getOptions().timezone),
    })
    if (error === "not_ended") {
      throw invalid(
        `${input.through} hasn't ended yet. A month can be approved once it is over`
      )
    }
    if (error === "already_approved") {
      throw invalid(`${input.through} is already approved`)
    }

    const months = monthsToApprove({
      through: input.through,
      approvedThrough,
      firstActivity: await firstActivityPeriod(service),
    })
    const now = new Date()
    const created = await service.createPeriodApprovals(
      months.map((period) => ({
        period,
        approved_by: input.approved_by ?? null,
        approved_at: now,
      }))
    )

    return new StepResponse(created, created.map((row) => row.id))
  },
  async (ids, { container }) => {
    if (!ids?.length) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.deletePeriodApprovals(ids)
  }
)
