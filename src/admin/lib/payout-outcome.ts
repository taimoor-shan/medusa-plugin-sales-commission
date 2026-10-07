export type PayoutOutcome = {
  kind: "full" | "short" | "over" | "invalid"
  /** How far the payout is from what is payable, always positive */
  difference: number
}

/**
 * What recording `amount` does against what is `payable`: pays it in full,
 * leaves the rest due, or goes beyond it. Works in whole minor units so the
 * message never shows a rounding artefact.
 */
export const payoutOutcome = ({
  amount,
  payable,
  decimals,
}: {
  amount: number
  payable: number
  decimals: number
}): PayoutOutcome => {
  const scale = 10 ** decimals
  const paid = Math.round(amount * scale)
  const owed = Math.round(payable * scale)

  if (!Number.isFinite(paid) || paid <= 0) {
    return { kind: "invalid", difference: 0 }
  }

  return {
    kind: paid === owed ? "full" : paid < owed ? "short" : "over",
    difference: Math.abs(paid - owed) / scale,
  }
}
