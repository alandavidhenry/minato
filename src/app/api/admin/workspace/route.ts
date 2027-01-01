// src/app/api/admin/workspace/route.ts
// Lets an owner admin open one customer's company to help them. While it is
// open, the /customer/admin pages work for that company. Everything is
// logged under the owner's own name, and owners can never sign.
import { cookies } from 'next/headers'
import { NextRequest, NextResponse } from 'next/server'

import {
  getWorkspaceCompanyId,
  requireOwner,
  WORKSPACE_COOKIE
} from '@/lib/access'
import { ActivityType, logActivity } from '@/lib/activity-logger'
import { getCustomerCompanyById } from '@/lib/customer-companies'

const EIGHT_HOURS = 8 * 60 * 60

export async function GET() {
  const access = await requireOwner()
  if (access.response) return access.response

  const id = await getWorkspaceCompanyId()
  const company = id ? await getCustomerCompanyById(id) : null
  return NextResponse.json({
    workspace: company ? { companyId: company.id, name: company.name } : null
  })
}

export async function POST(request: NextRequest) {
  const access = await requireOwner()
  if (access.response) return access.response

  const { companyId } = await request.json().catch(() => ({}))
  const company =
    typeof companyId === 'string'
      ? await getCustomerCompanyById(companyId)
      : null
  if (!company) {
    return NextResponse.json({ error: 'Company not found' }, { status: 404 })
  }

  const store = await cookies()
  store.set(WORKSPACE_COOKIE, company.id, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: EIGHT_HOURS
  })
  await logActivity({
    userId: access.user.id,
    userName: access.user.name,
    fileName: company.name,
    activityType: ActivityType.SUPPORT_ACCESS,
    companyId: company.id,
    ipAddress: request.headers.get('x-forwarded-for') ?? undefined
  })

  return NextResponse.json({
    workspace: { companyId: company.id, name: company.name }
  })
}

export async function DELETE() {
  const access = await requireOwner()
  if (access.response) return access.response

  const store = await cookies()
  store.delete(WORKSPACE_COOKIE)
  return NextResponse.json({ workspace: null })
}
