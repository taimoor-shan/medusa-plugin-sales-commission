import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { CommissionEntryDraft } from "../../lib/commission"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"

export const createCommissionEntriesStep = createStep(
  "create-commission-entries",
  async (drafts: CommissionEntryDraft[], { container }) => {
    if (!drafts.length) {
      return new StepResponse([], [] as string[])
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    const entries = await service.createCommissionEntries(drafts)

    return new StepResponse(
      entries,
      entries.map((entry) => entry.id)
    )
  },
  async (entryIds, { container }) => {
    if (!entryIds?.length) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.deleteCommissionEntries(entryIds)
  }
)
