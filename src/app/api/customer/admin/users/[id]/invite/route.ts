import { NextResponse } from 'next/server'

import { requireCompany } from '@/lib/access'
import { logActivity } from '@/lib/activity-logger'
import { checkUserChange } from '@/lib/company-user-rules'
import { findCompanyUser, sendInvitation, toActor } from '@/lib/company-users'
import { ActivityType } from '@/types/activity-log'

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status })
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireCompany('users:manage')
  if (access.response) return access.response
  const { companyId } = access

  try {
    const { id } = await params
    const target = await findCompanyUser(companyId, id)
    if (!target) return fail('User not found', 404)

    const refused = checkUserChange(toActor(access), target, {})
    if (refused) return fail(refused, 403)

    const { email, displayName, invitePending, deactivatedAt } = target
    if (!email || !invitePending || deactivatedAt) {
      return fail('This person has no invitation to resend', 409)
    }
    if (!(await sendInvitation(companyId, { email, displayName }))) {
      return fail('The invitation could not be sent. Try again later.', 502)
    }

    await logActivity({
      userId: access.user.id,
      userName: access.user.name,
      fileName: displayName,
      activityType: ActivityType.USER_INVITED,
      companyId
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error resending invitation:', error)
    return fail('Failed to resend the invitation', 500)
  }
}
