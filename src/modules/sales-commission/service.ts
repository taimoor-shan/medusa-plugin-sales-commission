import { MedusaService } from "@medusajs/framework/utils"
import ClientAssignment from "./models/client-assignment"
import CommissionAdjustment from "./models/commission-adjustment"
import CommissionEntry from "./models/commission-entry"
import CommissionPayout from "./models/commission-payout"
import RepReferral from "./models/rep-referral"
import SalesRep from "./models/sales-rep"
import SalesRepContract from "./models/sales-rep-contract"

export type SalesCommissionOptions = {
  /** Time zone that decides which month a payment counts in */
  timezone?: string
  /** Storefront base URL of the sales portal (Phase 2 invite links) */
  portal_url?: string
}

class SalesCommissionModuleService extends MedusaService({
  SalesRep,
  SalesRepContract,
  ClientAssignment,
  RepReferral,
  CommissionEntry,
  CommissionAdjustment,
  CommissionPayout,
}) {
  protected readonly options_: SalesCommissionOptions & { timezone: string }

  constructor(container: Record<string, unknown>, options?: SalesCommissionOptions) {
    super(...arguments)
    this.options_ = {
      ...options,
      timezone: options?.timezone ?? "Europe/Budapest",
    }
  }

  getOptions() {
    return this.options_
  }
}

export default SalesCommissionModuleService
