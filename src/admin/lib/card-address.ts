/**
 * The address of a business card as the admin box suggests and checks it.
 * The rule mirrors `normalizeCardSlug` in `src/lib/business-card.ts`: lowercase
 * letters, digits and single hyphens, 3 to 60 characters. The admin bundle
 * can't import the server's files, so keep the two in step; the module checks
 * again on save and says why it refuses, so this only saves a round trip.
 */

/** Letters that have no accent to drop, as the nearest plain letters */
const PLAIN_LETTERS: Record<string, string> = {
  // German
  ä: "ae",
  ö: "oe",
  ü: "ue",
  ß: "ss",
  // Others that don't split into a letter and an accent
  æ: "ae",
  œ: "oe",
  ø: "o",
  đ: "d",
  ð: "d",
  þ: "th",
  ł: "l",
  ı: "i",
}

/**
 * A name as an address: `Anna-Maria Müller` becomes `anna-maria-mueller`.
 * German umlauts are written out (`ae oe ue`, `ß` as `ss`), other accents are
 * dropped, apostrophes vanish (`O'Brien` is `obrien`) and anything else
 * becomes a hyphen, so words are joined by single hyphens. A name with no
 * Latin letters gives an empty suggestion.
 */
export const suggestCardAddress = (name: string): string =>
  name
    .toLowerCase()
    .replace(/[äöüßæœøđðþłı]/g, (letter) => PLAIN_LETTERS[letter])
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")

/**
 * What is wrong with an address as it is typed, in a short sentence, or null
 * when it is fine. Nothing typed is fine: the card then has no address yet.
 * Capitals and surrounding spaces are fine too, because the module tidies
 * them when it saves.
 */
export const cardAddressError = (value: string): string | null => {
  const address = value.trim().toLowerCase()

  if (!address) {
    return null
  }
  if (address.length < 3) {
    return "Use at least 3 characters"
  }
  if (address.length > 60) {
    return "Use at most 60 characters"
  }
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(address)) {
    return "Use letters, numbers and single hyphens only, like pirmin-troger"
  }

  return null
}
