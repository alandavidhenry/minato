// The company folder the signed-in person is looking at
import { redirect } from 'next/navigation'

import { getWorkspaceCompanyId } from '@/lib/access'
import { getCustomerCompanyById } from '@/lib/customer-companies'
import type { FileScope } from '@/lib/file-access'
import { getFileScope } from '@/lib/file-scope'
import { getServerSession } from '@/lib/session'
import { ADMIN_ROLES } from '@/types/rbac'

export async function requireCompanyLibrary(): Promise<
  FileScope & { root: string }
> {
  const session = await getServerSession()
  const user = session?.user
  let scope = await getFileScope(user)

  // An owner admin sees the company they have open, as its admin would
  if (user?.roles.some((role) => ADMIN_ROLES.includes(role))) {
    const companyId = await getWorkspaceCompanyId()
    const company = companyId ? await getCustomerCompanyById(companyId) : null
    scope = { ...scope, root: company?.folderPath ?? '' }
  }

  if (!scope.canRead || !scope.root) redirect('/unauthorized')
  return { ...scope, root: scope.root }
}
