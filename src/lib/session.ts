import { headers } from 'next/headers'

import { auth } from '@/lib/auth'
import {
  normaliseCompanyPermissions,
  type CompanyPermission
} from '@/types/company-permissions'
import { UserRole } from '@/types/rbac'

export interface AppSession {
  user: {
    id: string
    name: string
    email: string | null
    roles: UserRole[]
    customerCompanyId: string | null
    jobRole: string | null
    /** Ticks set by the Customer Admin; see getEffectivePermissions */
    companyPermissions: CompanyPermission[]
  }
}

// Resolves the signed-in user for server components and route handlers.
// Returns the same shape the NextAuth session had (roles as an array), so
// callers only needed their import changed.
export async function getServerSession(): Promise<AppSession | null> {
  const result = await auth.api.getSession({ headers: await headers() })
  if (!result) return null

  const { user } = result
  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      roles: [user.role as UserRole],
      customerCompanyId: user.customerCompanyId ?? null,
      jobRole: user.jobRole ?? null,
      companyPermissions: normaliseCompanyPermissions(user.companyPermissions)
    }
  }
}
