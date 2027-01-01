import bcrypt from 'bcryptjs'
import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import { APIError } from 'better-auth/api'
import { nextCookies } from 'better-auth/next-js'

import prisma from '@/lib/prisma'
import { getSignInBlock } from '@/lib/session-guard'

// Better Auth (replaces NextAuth v4). Email and password only. Sessions are
// stored in the Session table and read from the database on every request, so
// role and company changes made by admins apply immediately.
//
// Passwords are bcrypt hashes stored on Account (providerId "credential"), the
// same hashes as before the migration, so existing credentials still verify.
// Accounts are created by admins and the register route, not by self sign-up.
export const auth = betterAuth({
  appName: 'Minato',
  database: prismaAdapter(prisma, { provider: 'postgresql' }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 8,
    password: {
      hash: (password) => bcrypt.hash(password, 10),
      verify: ({ hash, password }) => bcrypt.compare(password, hash)
    }
  },
  user: {
    fields: { name: 'displayName' },
    additionalFields: {
      role: { type: 'string', required: false, input: false },
      jobRole: { type: 'string', required: false, input: false },
      customerCompanyId: { type: 'string', required: false, input: false },
      companyPermissions: { type: 'string[]', required: false, input: false }
    }
  },
  databaseHooks: {
    session: {
      create: {
        // Deactivated people and suspended companies cannot sign in
        before: async (session) => {
          const block = await getSignInBlock(session.userId)
          if (block) throw new APIError('FORBIDDEN', { code: block })
        }
      }
    }
  },
  // Better Auth rate-limits auth endpoints in production by default (3 sign-ins
  // per 10 s per IP). AUTH_RATE_LIMIT=off is set only for the Playwright job,
  // where parallel setup workers all sign in from 127.0.0.1.
  rateLimit: {
    enabled:
      process.env.NODE_ENV === 'production' &&
      process.env.AUTH_RATE_LIMIT !== 'off'
  },
  plugins: [
    // Must stay last so Set-Cookie headers from server actions reach Next.
    nextCookies()
  ]
})

export type Auth = typeof auth
