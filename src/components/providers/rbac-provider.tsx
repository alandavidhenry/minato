'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from 'react'

import { useSession } from '@/lib/auth-client'
import {
  getEffectivePermissions,
  type CompanyPermission
} from '@/types/company-permissions'
import { ADMIN_ROLES, UserRole, hasRole, RBACUser } from '@/types/rbac'

/** The customer company an owner admin has open for support */
export interface Workspace {
  companyId: string
  name: string
}

// Everything here only decides what to show. The API checks access itself
// (src/lib/access.ts).
interface RBACContextType {
  user: RBACUser | null
  /** Owner admin (the Minato team) */
  isAdmin: boolean
  /** Customer Admin, or an owner admin with a company open */
  isCompanyAdmin: boolean
  isAuthenticated: boolean
  isLoading: boolean
  hasRole: (role: UserRole) => boolean
  /** Whether the user holds this permission in the company they are in */
  can: (permission: CompanyPermission) => boolean
  workspace: Workspace | null
  openWorkspace: (companyId: string) => Promise<boolean>
  closeWorkspace: () => Promise<void>
}

const RBACContext = createContext<RBACContextType>({
  user: null,
  isAdmin: false,
  isCompanyAdmin: false,
  isAuthenticated: false,
  isLoading: true,
  hasRole: () => false,
  can: () => false,
  workspace: null,
  openWorkspace: async () => false,
  closeWorkspace: async () => undefined
})

export const useRBAC = () => useContext(RBACContext)

const WORKSPACE_API = '/api/admin/workspace'

export function RBACProvider({
  children
}: {
  readonly children: React.ReactNode
}) {
  const { data: session, status } = useSession()
  // undefined = not loaded yet
  const [workspace, setWorkspace] = useState<Workspace | null | undefined>()

  const user = useMemo<RBACUser | null>(() => {
    if (!session?.user) return null
    return {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      image: null,
      roles: session.user.roles || [UserRole.CUSTOMER_USER]
    }
  }, [session?.user])

  const isAdmin = user
    ? ADMIN_ROLES.some((role) => user.roles.includes(role))
    : false

  useEffect(() => {
    if (!isAdmin) return
    let cancelled = false
    void fetch(WORKSPACE_API)
      .then((res) => (res.ok ? res.json() : { workspace: null }))
      .catch(() => ({ workspace: null }))
      .then((body) => {
        if (!cancelled) setWorkspace(body.workspace ?? null)
      })
    return () => {
      cancelled = true
    }
  }, [isAdmin])

  const openWorkspace = useCallback(async (companyId: string) => {
    const res = await fetch(WORKSPACE_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ companyId })
    })
    if (!res.ok) return false
    setWorkspace((await res.json()).workspace)
    return true
  }, [])

  const closeWorkspace = useCallback(async () => {
    const res = await fetch(WORKSPACE_API, { method: 'DELETE' })
    if (res.ok) setWorkspace(null)
  }, [])

  const contextValue = useMemo<RBACContextType>(() => {
    const open = isAdmin ? (workspace ?? null) : null
    const permissions =
      isAdmin && !open
        ? []
        : getEffectivePermissions({
            roles: user?.roles ?? [],
            companyPermissions: session?.user?.companyPermissions
          })
    return {
      user,
      isAdmin,
      isCompanyAdmin: open !== null || hasRole(user, UserRole.CUSTOMER_ADMIN),
      isAuthenticated: status === 'authenticated',
      isLoading: status === 'loading' || (isAdmin && workspace === undefined),
      hasRole: (role) => hasRole(user, role),
      can: (permission) => permissions.includes(permission),
      workspace: open,
      openWorkspace,
      closeWorkspace
    }
  }, [
    user,
    isAdmin,
    workspace,
    status,
    session?.user?.companyPermissions,
    openWorkspace,
    closeWorkspace
  ])

  return (
    <RBACContext.Provider value={contextValue}>{children}</RBACContext.Provider>
  )
}
