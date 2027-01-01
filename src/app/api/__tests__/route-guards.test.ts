// Fails when an API route is added without saying who may call it. This checks
// that a guard is present in every handler, not that it is the right one: the
// per-route tests and tenant-isolation tests cover that.
import { readdirSync, readFileSync } from 'fs'
import path from 'path'

import { describe, expect, it } from 'vitest'

const API_ROOT = path.join(process.cwd(), 'src', 'app', 'api')

// Which guard each area must use
const AREA_GUARDS: [prefix: string, guard: RegExp][] = [
  ['admin/', /\brequireOwner\(/],
  ['customer/admin/', /\brequireCompany\(/],
  ['customer/', /\brequireSigner\(/],
  ['documents/', /\brequire(FileScope|Owner)\(/],
  ['folders/', /\brequireFileScope\(/],
  ['scan/', /\brequireOwner\(/]
]

// Everything else is listed here with the reason. Think hard before adding one.
const EXCEPTIONS: Record<string, string> = {
  'auth/[...all]': 'Better Auth handles its own requests',
  'auth/forgot-password': 'public; same reply for every email',
  'auth/register': 'owner only (checked below)',
  'auth/reset-password': 'public; needs an emailed token',
  'cron/reminders': 'needs CRON_SECRET',
  'documents/proxy': 'signed in; only opens signed storage links',
  'documents/public-proxy': 'public; only opens signed storage links',
  health: 'public liveness check',
  'health/deep': 'public readiness check',
  profile: 'signed in; own profile only',
  'shorturl/[code]': 'public redirect; code is unguessable and expires',
  'shorturl/create': 'signed in; own storage links only',
  signup: 'public; off unless SIGNUP_ENABLED, rate limited',
  'signoff/[companyId]': 'public kiosk',
  'signoff/[companyId]/[assignmentId]': 'public kiosk',
  'signoff/[companyId]/[assignmentId]/upload-file': 'public kiosk'
}

function listRoutes(dir = API_ROOT): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return listRoutes(full)
    return entry.name === 'route.ts'
      ? [path.relative(API_ROOT, dir).split(path.sep).join('/')]
      : []
  })
}

function handlersOf(source: string): string[] {
  return source
    .split(
      /^(?=export (?:async function|const) (?:GET|POST|PUT|PATCH|DELETE)\b)/m
    )
    .slice(1)
}

const routes = listRoutes()

describe('API route guards', () => {
  it('finds the routes', () => {
    expect(routes.length).toBeGreaterThan(80)
  })

  it('has no exception for a route that no longer exists', () => {
    expect(Object.keys(EXCEPTIONS).filter((r) => !routes.includes(r))).toEqual(
      []
    )
  })

  it.each(routes.filter((route) => !(route in EXCEPTIONS)))(
    '%s guards every handler',
    (route) => {
      const guard = AREA_GUARDS.find(([prefix]) =>
        `${route}/`.startsWith(prefix)
      )
      expect(guard, `No guard is defined for api/${route}`).toBeDefined()

      const source = readFileSync(
        path.join(API_ROOT, route, 'route.ts'),
        'utf8'
      )
      const handlers = handlersOf(source)
      expect(handlers.length).toBeGreaterThan(0)
      for (const handler of handlers) expect(handler).toMatch(guard![1])
    }
  )

  it('keeps registration to owners', () => {
    const source = readFileSync(
      path.join(API_ROOT, 'auth', 'register', 'route.ts'),
      'utf8'
    )
    for (const handler of handlersOf(source)) {
      expect(handler).toMatch(/\brequireOwner\(/)
    }
  })
})
