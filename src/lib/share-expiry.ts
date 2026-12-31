// src/lib/share-expiry.ts
// How long a shared link stays valid. Capped, because a signed storage link
// cannot be withdrawn once it has been sent.
export const DEFAULT_SHARE_DAYS = 7
export const MAX_SHARE_DAYS = 90

/** Whole days from 1 to 90; anything unusable falls back to the default */
export function parseShareDays(value: unknown): number {
  const days =
    typeof value === 'string' ? Number.parseInt(value, 10) : Number(value)
  if (value === null || !Number.isFinite(days) || days <= 0) {
    return DEFAULT_SHARE_DAYS
  }
  return Math.min(MAX_SHARE_DAYS, Math.max(1, Math.trunc(days)))
}
