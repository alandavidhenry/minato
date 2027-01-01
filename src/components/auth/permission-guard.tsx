'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

import { useRBAC } from '@/components/providers/rbac-provider'
import type { CompanyPermission } from '@/types/company-permissions'
import { CUSTOMER_ROLES } from '@/types/rbac'

interface GuardProps {
  readonly children: React.ReactNode
}

// Shows the page only when allowed, and otherwise sends the visitor to
// /unauthorized. The API makes the real decision (src/lib/access.ts).
function PageGuard({ allowed, children }: GuardProps & { allowed: boolean }) {
  const { isLoading } = useRBAC()
  const router = useRouter()

  useEffect(() => {
    if (!isLoading && !allowed) router.push('/unauthorized')
  }, [allowed, isLoading, router])

  if (isLoading || !allowed) return null
  return <>{children}</>
}

/** Owner admin pages */
export function AdminPageGuard({ children }: GuardProps) {
  const { isAdmin } = useRBAC()
  return <PageGuard allowed={isAdmin}>{children}</PageGuard>
}

/** Customer pages; owner admins need a company open for support */
export function CustomerPageGuard({ children }: GuardProps) {
  const { hasRole, workspace } = useRBAC()
  const isCustomer = CUSTOMER_ROLES.some((role) => hasRole(role))
  return (
    <PageGuard allowed={isCustomer || workspace !== null}>{children}</PageGuard>
  )
}

/** Company pages that need a Customer Admin or a particular tick */
export function CompanyPageGuard({
  needs,
  children
}: GuardProps & { readonly needs: CompanyPermission | 'admin' }) {
  const { can, isCompanyAdmin } = useRBAC()
  return (
    <PageGuard allowed={needs === 'admin' ? isCompanyAdmin : can(needs)}>
      {children}
    </PageGuard>
  )
}
