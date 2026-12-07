import { NextResponse } from 'next/server'

import { getServerSession } from '@/lib/session'
import { getUsersByCompany } from '@/lib/user-database'
import { UserRole } from '@/types/rbac'

export async function GET() {
  const session = await getServerSession()
  const roles = session?.user?.roles ?? []

  if (!roles.includes(UserRole.CUSTOMER_ADMIN)) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 })
  }

  const companyId = session?.user?.customerCompanyId
  if (!companyId) {
    return NextResponse.json({ error: 'No company assigned.' }, { status: 403 })
  }

  try {
    const users = await getUsersByCompany(companyId)
    return NextResponse.json({
      users: users.map((u) => ({
        id: u.id,
        displayName: u.displayName,
        role: u.role,
        jobRole: u.jobRole
      }))
    })
  } catch (error) {
    console.error('Error fetching company users:', error)
    return NextResponse.json(
      { error: 'Failed to fetch users' },
      { status: 500 }
    )
  }
}
