import SalesCommissionModuleService from "../modules/sales-commission/service"

/** A resend has to wait this long after the link was last emailed */
export const RESEND_COOLDOWN_MS = 60_000

const positive = (value: unknown, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.floor(value)
    : fallback

/** The recruiting settings, with defaults for what the owner left unset. */
export const recruitingSettings = (service: SalesCommissionModuleService) => {
  const options = service.getOptions()
  const months = options.level2_default_months

  return {
    invite_days: positive(options.invite_days, 14),
    max_open_invites: positive(options.max_open_invites, 20),
    level2_default_rate:
      typeof options.level2_default_rate === "number" &&
      options.level2_default_rate >= 0 &&
      options.level2_default_rate <= 100
        ? options.level2_default_rate
        : 2,
    /** null means until the owner ends it */
    level2_default_months:
      months === 0 ? null : positive(months, 24),
  }
}

/** A language tag such as "en" or "hu-HU", or null for anything else. */
export const normalizeLocale = (locale?: string | null): string | null => {
  const value = locale?.trim()

  return value && /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(value) ? value : null
}
