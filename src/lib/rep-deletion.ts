/**
 * Whether a rep can be deleted, and if not, why.
 *
 * A rep with money on record stays: statements, reports and the other reps'
 * Level 2 lines are built from those rows, so deleting the rep would change
 * numbers that were already paid out or reported. Such a rep is deactivated
 * instead. What would still earn commission or wait for a decision has to be
 * settled first.
 */

/** Sent with the error of a refused deletion, for anyone calling the API */
export const REP_DELETE_BLOCKED = "rep_delete_blocked"

export type RepDeletionFacts = {
  /** Commission entries the rep earned, plus those others earned (Level 2) from the rep's clients */
  commission_entries: number
  adjustments: number
  payouts: number
  /** Clients assigned to the rep now */
  clients: number
  /** Reps the rep refers whose Level 2 is still running */
  recruits: number
  /** Applications from the rep's recruits that wait for the owner's decision */
  applications: number
  /** Unpaid orders that would earn the rep commission once they are paid */
  unpaid_orders: number
}

export type RepDeletionBlockerCode =
  | "money"
  | "clients"
  | "recruits"
  | "applications"
  | "unpaid_orders"

export type RepDeletionBlocker = {
  code: RepDeletionBlockerCode
  count: number
  message: string
}

const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`

/** "a", "a and b", "a, b and c" */
const sentence = (parts: string[]) =>
  parts.length < 2
    ? parts.join("")
    : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`

export const repDeletionBlockers = (
  facts: RepDeletionFacts
): RepDeletionBlocker[] => {
  const blockers: RepDeletionBlocker[] = []

  const onRecord: string[] = []
  if (facts.commission_entries > 0) {
    onRecord.push(
      plural(facts.commission_entries, "commission entry", "commission entries")
    )
  }
  if (facts.adjustments > 0) {
    onRecord.push(plural(facts.adjustments, "adjustment"))
  }
  if (facts.payouts > 0) {
    onRecord.push(plural(facts.payouts, "payout"))
  }
  if (onRecord.length) {
    blockers.push({
      code: "money",
      count: facts.commission_entries + facts.adjustments + facts.payouts,
      message: `Has ${sentence(onRecord)} on record`,
    })
  }

  if (facts.clients > 0) {
    blockers.push({
      code: "clients",
      count: facts.clients,
      message: `Has ${plural(facts.clients, "current client")}. Move or end them first`,
    })
  }
  if (facts.recruits > 0) {
    blockers.push({
      code: "recruits",
      count: facts.recruits,
      message: `Is the Level 2 referrer of ${plural(facts.recruits, "rep")}. End the link first`,
    })
  }
  if (facts.applications > 0) {
    blockers.push({
      code: "applications",
      count: facts.applications,
      message: `${plural(facts.applications, "application")} from their recruits ${facts.applications === 1 ? "is" : "are"} waiting for a decision`,
    })
  }
  if (facts.unpaid_orders > 0) {
    blockers.push({
      code: "unpaid_orders",
      count: facts.unpaid_orders,
      message: `${plural(facts.unpaid_orders, "unpaid order")} would still earn them commission once paid`,
    })
  }

  return blockers
}

/** What the API says when a deletion is refused. */
export const repDeletionMessage = (blockers: RepDeletionBlocker[]) =>
  `This rep can't be deleted: ${blockers.map((blocker) => blocker.message).join("; ")}`
