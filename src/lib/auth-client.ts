'use client'

import { inferAdditionalFields } from 'better-auth/client/plugins'
import { createAuthClient } from 'better-auth/react'

import type { Auth } from '@/lib/auth'
import {
  normaliseCompanyPermissions,
  type CompanyPermission
} from '@/types/company-permissions'
import type { UserRole } from '@/types/rbac'

export const authClient = createAuthClient({
  plugins: [inferAdditionalFields<Auth>()]
})

export interface ClientSession {
  user: {
    id: string
    name: string
    email: string | null
    roles: UserRole[]
    customerCompanyId: string | null
    jobRole: string | null
    companyPermissions: CompanyPermission[]
  }
}

// Same shape as the NextAuth useSession hook this replaces, so components
// keep reading data.user.roles and status.
export function useSession() {
  const { data, isPending, refetch } = authClient.useSession()
  const user = data?.user

  const session: ClientSession | null = user
    ? {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          roles: [user.role as UserRole],
          customerCompanyId: user.customerCompanyId ?? null,
          jobRole: user.jobRole ?? null,
          companyPermissions: normaliseCompanyPermissions(
            user.companyPermissions
          )
        }
      }
    : null

  return {
    data: session,
    status: isPending
      ? ('loading' as const)
      : session
        ? ('authenticated' as const)
        : ('unauthenticated' as const),
    update: () => refetch()
  }
}

export async function signInWithEmail(email: string, password: string) {
  return authClient.signIn.email({ email, password })
}

export async function signOut({
  callbackUrl = '/'
}: { callbackUrl?: string } = {}) {
  await authClient.signOut()
  globalThis.location.assign(callbackUrl)
}
