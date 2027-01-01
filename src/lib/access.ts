// src/lib/access.ts
// The tenant boundary. Every API route that is not public calls one of these
// before touching data, and takes the company id from the result, never from
// the request (ADR-016).
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

import { getServerSession, type AppSession } from '@/lib/session'
import {
  getEffectivePermissions,
  type CompanyPermission
} from '@/types/company-permissions'
import { ADMIN_ROLES, CUSTOMER_ROLES, UserRole } from '@/types/rbac'

/** Which company an owner admin has open for support */
export const WORKSPACE_COOKIE = 'minato_workspace'

type SessionUser = AppSession['user']

interface Denied {
  response: NextResponse
}

export interface OwnerAccess {
  response: null
  user: SessionUser
}

export interface CompanyAccess {
  response: null
  user: SessionUser
  companyId: string
  /** An owner admin working inside a customer's company */
  isSupport: boolean
  /** Customer Admin of this company, or an owner admin in support */
  isCompanyAdmin: boolean
  permissions: readonly CompanyPermission[]
}

function deny(error: string, status = 403): Denied {
  return { response: NextResponse.json({ error }, { status }) }
}

function isOwner(user: SessionUser | undefined): boolean {
  return (user?.roles ?? []).some((role) => ADMIN_ROLES.includes(role))
}

/** Owner admins (the Minato team) only */
export async function requireOwner(): Promise<OwnerAccess | Denied> {
  const session = await getServerSession()
  if (!session || !isOwner(session.user)) {
    return deny('Unauthorized. Admin access required.')
  }
  return { response: null, user: session.user }
}

/** The company an owner admin has open, or null */
export async function getWorkspaceCompanyId(): Promise<string | null> {
  const store = await cookies()
  return store.get(WORKSPACE_COOKIE)?.value || null
}

/**
 * Someone acting within one company. 'admin' needs a Customer Admin; a
 * permission needs that tick; 'member' lets in anyone who belongs to the
 * company. Owner admins pass for the company they have opened for support.
 */
export async function requireCompany(
  needs: CompanyPermission | 'admin' | 'member'
): Promise<CompanyAccess | Denied> {
  const session = await getServerSession()
  const user = session?.user
  if (!user) return deny('Unauthorized.')

  const isSupport = isOwner(user)
  const isCompanyAdmin =
    isSupport || user.roles.includes(UserRole.CUSTOMER_ADMIN)
  const permissions = getEffectivePermissions(user)

  const allowed =
    needs === 'member'
      ? isSupport || user.roles.some((role) => CUSTOMER_ROLES.includes(role))
      : needs === 'admin'
        ? isCompanyAdmin
        : permissions.includes(needs)
  if (!allowed) return deny('Unauthorized.')

  const companyId = isSupport
    ? await getWorkspaceCompanyId()
    : user.customerCompanyId
  if (!companyId) return deny('No company assigned.')

  return {
    response: null,
    user,
    companyId,
    isSupport,
    isCompanyAdmin,
    permissions
  }
}

/**
 * Someone signing their own documents. Owner admins are refused: nobody may
 * sign on a customer's behalf.
 */
export async function requireSigner(): Promise<
  (OwnerAccess & { companyId: string }) | Denied
> {
  const session = await getServerSession()
  const user = session?.user
  if (!user?.roles?.some((role) => CUSTOMER_ROLES.includes(role))) {
    return deny('Unauthorized.')
  }
  if (!user.id || !user.customerCompanyId) {
    return deny('No company associated with this account.')
  }
  return { response: null, user, companyId: user.customerCompanyId }
}
