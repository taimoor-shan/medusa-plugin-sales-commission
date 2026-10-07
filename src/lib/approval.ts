import { nextPeriod, periodsBetween } from "./period"

/** The latest month the owner has approved, or null when none is. */
export const latestApproved = (periods: string[]): string | null =>
  periods.length ? [...periods].sort()[periods.length - 1] : null

export type ApprovalError = "not_ended" | "already_approved"

/**
 * Why the months up to `through` can't be approved now, or null if they can.
 * A month can only be approved once it has ended, and approval only moves
 * forward.
 */
export const approvalError = ({
  through,
  approvedThrough,
  currentPeriod,
}: {
  through: string
  approvedThrough: string | null
  currentPeriod: string
}): ApprovalError | null => {
  if (through >= currentPeriod) {
    return "not_ended"
  }
  if (approvedThrough !== null && through <= approvedThrough) {
    return "already_approved"
  }

  return null
}

/** The months an approval through `through` newly covers. */
export const monthsToApprove = ({
  through,
  approvedThrough,
  firstActivity,
}: {
  through: string
  approvedThrough: string | null
  /** The earliest month with any commission activity, so the list doesn't reach back for ever */
  firstActivity: string | null
}): string[] => {
  const from = approvedThrough
    ? nextPeriod(approvedThrough)
    : (firstActivity ?? through)

  return periodsBetween(from < through ? from : through, through)
}
