import { MedusaService } from "@medusajs/framework/utils"
import ClientAssignment from "./models/client-assignment"
import CommissionAdjustment from "./models/commission-adjustment"
import CommissionEntry from "./models/commission-entry"
import CommissionPayout from "./models/commission-payout"
import FxRate from "./models/fx-rate"
import LinkClaim from "./models/link-claim"
import PeriodApproval from "./models/period-approval"
import RepInvite from "./models/rep-invite"
import RepReferral from "./models/rep-referral"
import SalesRep from "./models/sales-rep"
import SalesRepContract from "./models/sales-rep-contract"

export type SalesCommissionOptions = {
  /** Time zone that decides which month a payment counts in */
  timezone?: string
  /** Storefront base URL of the sales portal; invite and password links are built from it */
  portal_url?: string
  /** Fetch missing exchange rates from the ECB. Default true; tests turn it off */
  fx_auto_fetch?: boolean
  /** Smallest amount worth paying out, per lowercase currency code. Default none */
  minimum_payout?: Record<string, number>
  /** Day of the month the owner usually pays (1 to 28); shown to reps as the next run */
  payout_day?: number
  /** How long an invite link works, in days. Default 14 */
  invite_days?: number
  /** How many invites one rep can have waiting at once (sent, or applied and not decided). Default 20 */
  max_open_invites?: number
  /** Level 2 rate (percent) the approval form starts with. Default 2 */
  level2_default_rate?: number
  /** Months Level 2 lasts when the form is left as it is; 0 means until the owner ends it. Default 24 */
  level2_default_months?: number
  /** The storefront's address (https://infinytree.com): client links are built on it. Without it a rep's link is shown as the bare code */
  storefront_url?: string
}

class SalesCommissionModuleService extends MedusaService({
  SalesRep,
  SalesRepContract,
  ClientAssignment,
  RepReferral,
  CommissionEntry,
  CommissionAdjustment,
  CommissionPayout,
  PeriodApproval,
  FxRate,
  RepInvite,
  LinkClaim,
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
