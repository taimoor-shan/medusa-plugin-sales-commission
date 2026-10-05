export type OpenReferral = {
  referrer_sales_rep_id: string
  referred_sales_rep_id: string
}

/**
 * Why `referrerId` may not become the referrer of `referredId`, or null if it
 * may. Replacing the referred rep's current referrer is allowed.
 */
export const referralError = ({
  referrerId,
  referredId,
  openReferrals,
}: {
  referrerId: string
  referredId: string
  openReferrals: OpenReferral[]
}): "self" | "cycle" | null => {
  if (referrerId === referredId) {
    return "self"
  }

  const referrerOf = new Map(
    openReferrals.map((referral) => [
      referral.referred_sales_rep_id,
      referral.referrer_sales_rep_id,
    ])
  )

  // Walk up from the new referrer; reaching the referred rep closes a loop
  const seen = new Set<string>()
  for (
    let rep: string | undefined = referrerId;
    rep !== undefined && !seen.has(rep);
    rep = referrerOf.get(rep)
  ) {
    if (rep === referredId) {
      return "cycle"
    }
    seen.add(rep)
  }

  return null
}
