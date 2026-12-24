// Reads the Maximum Review Period from an RA header (D14). Shared by the
// standard and hazard-category parsers.

const REVIEW_PERIOD = /^(\d+)\s*(years?|yrs?|months?)$/i

/**
 * Maximum Review Period in months, e.g. '2 Years' gives 24. Returns null for
 * anything else, so the parser can flag it for review.
 */
export function parseReviewPeriod(text: string): number | null {
  const match = REVIEW_PERIOD.exec(text.trim())
  if (!match) return null
  const amount = Number.parseInt(match[1], 10)
  const months = /^y/i.test(match[2]) ? amount * 12 : amount
  return months >= 1 && months <= 120 ? months : null
}
