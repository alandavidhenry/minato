// Limits on public endpoints that send email. Counted in the database so they
// hold across restarts and instances.
import { createHash } from 'crypto'

import prisma from './prisma'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

export interface RateLimitRule {
  limit: number
  windowMs: number
}

// The email service allows about 100 emails a day, shared with reminders
const PER_IP: RateLimitRule = { limit: 5, windowMs: HOUR }
const PER_EMAIL: RateLimitRule = { limit: 3, windowMs: DAY }
const PER_DAY: RateLimitRule = { limit: 40, windowMs: DAY }

/**
 * The address the request really came from. Azure App Service appends it to
 * x-forwarded-for, so only the last entry can be trusted: earlier ones are
 * whatever the caller sent.
 */
export function getClientIp(request: Request): string {
  const last = request.headers.get('x-forwarded-for')?.split(',').pop()?.trim()
  if (!last) return 'unknown'
  const ipv6 = /^\[(.+)\](?::\d+)?$/.exec(last)
  if (ipv6) return ipv6[1]
  return /^[\d.]+:\d+$/.test(last) ? last.split(':')[0] : last
}

/** Counts one request. False once the limit for the current window is passed. */
export async function consumeRateLimit(
  key: string,
  { limit, windowMs }: RateLimitRule,
  now = new Date()
): Promise<boolean> {
  const hashed = createHash('sha256').update(key).digest('hex')
  const expiresAt = new Date(now.getTime() + windowMs)
  // One statement, so simultaneous requests are each counted
  const [row] = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "expiresAt")
    VALUES (${hashed}, 1, ${expiresAt})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."expiresAt" <= ${now} THEN 1
        ELSE "RateLimit"."count" + 1 END,
      "expiresAt" = CASE WHEN "RateLimit"."expiresAt" <= ${now} THEN ${expiresAt}
        ELSE "RateLimit"."expiresAt" END
    RETURNING "count"`
  return row.count <= limit
}

/**
 * Whether a public request may send an email: limits per caller, per address
 * and overall. `purpose` keeps sign-ups from using up password resets.
 */
export async function checkEmailRequestLimits(
  request: Request,
  purpose: 'reset' | 'signup',
  email: string
): Promise<boolean> {
  const address = email.toLowerCase().trim()
  // In this order, so a blocked caller cannot use up the shared allowance
  return (
    (await consumeRateLimit(`${purpose}:ip:${getClientIp(request)}`, PER_IP)) &&
    (await consumeRateLimit(`${purpose}:email:${address}`, PER_EMAIL)) &&
    (await consumeRateLimit(`${purpose}:all`, PER_DAY))
  )
}

export async function deleteExpiredRateLimits(now = new Date()): Promise<void> {
  await prisma.rateLimit.deleteMany({ where: { expiresAt: { lt: now } } })
}
