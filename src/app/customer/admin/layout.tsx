'use client'

import { usePathname } from 'next/navigation'

import { CompanyPageGuard } from '@/components/auth/permission-guard'
import type { CompanyPermission } from '@/types/company-permissions'

// What each company page needs. Anything not listed is for Customer Admins.
const PAGE_NEEDS: Record<string, CompanyPermission> = {
  completions: 'completions:view',
  'risk-assessments': 'ra:edit',
  users: 'users:manage'
}

export default function CompanyAdminLayout({
  children
}: {
  readonly children: React.ReactNode
}) {
  const section = (usePathname() ?? '').split('/')[3] ?? ''
  return (
    <CompanyPageGuard key={section} needs={PAGE_NEEDS[section] ?? 'admin'}>
      {children}
    </CompanyPageGuard>
  )
}
