// src/lib/file-scope.ts
// Works out which part of the file library the signed-in person may use.
// Routes then check each path with canAccessPath (src/lib/file-access.ts).
import { NextResponse } from 'next/server'

import { getCustomerCompanyById } from '@/lib/customer-companies'
import type { FileScope } from '@/lib/file-access'
import { getServerSession, type AppSession } from '@/lib/session'
import { getEffectivePermissions } from '@/types/company-permissions'
import { ADMIN_ROLES } from '@/types/rbac'

const NO_ACCESS: FileScope = { root: '', canRead: false, canWrite: false }

export async function getFileScope(
  user: AppSession['user'] | null | undefined
): Promise<FileScope> {
  if (!user) return NO_ACCESS
  if (user.roles.some((role) => ADMIN_ROLES.includes(role))) {
    return { root: null, canRead: true, canWrite: true }
  }

  const permissions = getEffectivePermissions(user)
  if (!user.customerCompanyId || !permissions.includes('files:view')) {
    return NO_ACCESS
  }
  const company = await getCustomerCompanyById(user.customerCompanyId)
  if (!company?.folderPath) return NO_ACCESS

  return {
    root: company.folderPath,
    canRead: true,
    canWrite: permissions.includes('files:manage')
  }
}

export type FileRequest =
  | { response: NextResponse }
  | { response: null; user: AppSession['user']; scope: FileScope }

/** 401 when signed out, 403 for anyone with no file access at all */
export async function requireFileScope(): Promise<FileRequest> {
  const session = await getServerSession()
  if (!session?.user) {
    return {
      response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
  }
  const scope = await getFileScope(session.user)
  if (!scope.canRead) {
    return {
      response: NextResponse.json({ error: 'Unauthorized.' }, { status: 403 })
    }
  }
  return { response: null, user: session.user, scope }
}
