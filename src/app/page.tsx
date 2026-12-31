// src/app/page.tsx
import { redirect } from 'next/navigation'

import { getServerSession } from '@/lib/session'
import { ADMIN_ROLES, UserRole } from '@/types/rbac'

// The landing route sends each role to its natural home. There is no standalone
// home page — the relevant dashboard/list is the home page.
export default async function Home() {
  const session = await getServerSession()
  const roles = session?.user?.roles ?? []

  if (!session?.user) redirect('/auth/signin')

  if (roles.some((role) => ADMIN_ROLES.includes(role))) redirect('/admin')
  if (roles.includes(UserRole.CUSTOMER_ADMIN)) {
    redirect('/customer/admin/completions')
  }
  // A customer user with no company cannot reach any page, so send them to
  // /unauthorized rather than back to a page that would redirect here again.
  if (roles.includes(UserRole.CUSTOMER_USER)) {
    redirect(
      session.user.customerCompanyId ? '/customer/documents' : '/unauthorized'
    )
  }

  redirect('/auth/signin')
}
