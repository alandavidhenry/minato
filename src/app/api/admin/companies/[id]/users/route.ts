// src/app/api/admin/companies/[id]/users/route.ts
import { NextRequest, NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import { getUsersByCompany } from '@/lib/user-database'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const { id: customerCompanyId } = await params
    const users = await getUsersByCompany(customerCompanyId)
    return NextResponse.json({
      users: users.map((u) => ({
        id: u.id,
        displayName: u.displayName,
        email: u.email,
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
