import { NextRequest, NextResponse } from 'next/server'

import { requireCompany } from '@/lib/access'
import { logActivity } from '@/lib/activity-logger'
import { enrollUserInMatchingAssignments } from '@/lib/assignments'
import { checkUserChange } from '@/lib/company-user-rules'
import {
  asObject,
  INVALID,
  isEmailTaken,
  isValidLineManager,
  listCompanyUsers,
  parseEmail,
  parseName,
  parseOptionalText,
  sendInvitation,
  toActor
} from '@/lib/company-users'
import prisma from '@/lib/prisma'
import { getUsersByCompany } from '@/lib/user-database'
import { ActivityType } from '@/types/activity-log'
import { normaliseCompanyPermissions } from '@/types/company-permissions'
import { UserRole } from '@/types/rbac'

const EMAIL_UNAVAILABLE = 'That email address cannot be used'

function fail(error: string, status = 400) {
  return NextResponse.json({ error }, { status })
}

// People who manage users get the whole record. People who only assign
// documents get names and job roles.
export async function GET(request: NextRequest) {
  let access = await requireCompany('users:manage')
  const manages = !access.response
  if (access.response) access = await requireCompany('ra:approve')
  if (access.response) return access.response
  const { companyId } = access

  try {
    if (manages) {
      const includeDeactivated =
        request.nextUrl.searchParams.get('includeDeactivated') === '1'
      const users = await listCompanyUsers(companyId, includeDeactivated)
      return NextResponse.json({ users })
    }

    const users = await getUsersByCompany(companyId)
    return NextResponse.json({
      users: users
        .filter((u) => !u.deactivatedAt)
        .map((u) => ({
          id: u.id,
          displayName: u.displayName,
          role: u.role,
          jobRole: u.jobRole
        }))
    })
  } catch (error) {
    console.error('Error fetching company users:', error)
    return fail('Failed to fetch users', 500)
  }
}

export async function POST(request: NextRequest) {
  const access = await requireCompany('users:manage')
  if (access.response) return access.response
  const { companyId } = access

  try {
    const body = asObject(await request.json().catch(() => null))
    if (!body) return fail(INVALID)

    const displayName = parseName(body.displayName)
    const email = parseEmail(body.email)
    const jobRole = parseOptionalText(body.jobRole)
    const lineManagerId = parseOptionalText(body.lineManagerId)
    if (!displayName) return fail('Enter a name of up to 100 characters')
    if (email === undefined) return fail('Enter a valid email address')
    if (jobRole === undefined) return fail('Job role is too long')
    if (lineManagerId === undefined) return fail(INVALID)

    const role = body.role ?? UserRole.CUSTOMER_USER
    const requested = body.companyPermissions ?? []
    const refused = checkUserChange(toActor(access), null, {
      role,
      companyPermissions: requested
    })
    if (refused) {
      return fail(refused, refused.startsWith('Invalid') ? 400 : 403)
    }
    const companyPermissions = normaliseCompanyPermissions(requested)

    // Without an email they sign on the kiosk and cannot sign in
    if (!email) {
      if (!lineManagerId) {
        return fail('Choose a line manager for someone without an email')
      }
      if (role !== UserRole.CUSTOMER_USER || companyPermissions.length > 0) {
        return fail('Someone without an email cannot be given access')
      }
    }
    if (
      lineManagerId &&
      !(await isValidLineManager(companyId, lineManagerId))
    ) {
      return fail('Choose a line manager from your company who has an email')
    }
    if (email && (await isEmailTaken(email))) {
      return fail(EMAIL_UNAVAILABLE, 409)
    }

    const user = await prisma.user.create({
      data: {
        email,
        displayName,
        role: role as UserRole,
        jobRole,
        lineManagerId,
        companyPermissions,
        customerCompanyId: companyId
      },
      select: { id: true }
    })

    await enrollUserInMatchingAssignments(user.id, companyId, jobRole)

    const inviteSent = email
      ? await sendInvitation(companyId, { email, displayName })
      : undefined

    await logActivity({
      userId: access.user.id,
      userName: access.user.name,
      fileName: displayName,
      activityType: inviteSent
        ? ActivityType.USER_INVITED
        : ActivityType.USER_CREATED,
      companyId
    })

    return NextResponse.json(
      { user: { id: user.id }, inviteSent },
      { status: 201 }
    )
  } catch (error) {
    // Someone took the email between the check and the insert
    if ((error as { code?: string }).code === 'P2002') {
      return fail(EMAIL_UNAVAILABLE, 409)
    }
    console.error('Error creating company user:', error)
    return fail('Failed to add user', 500)
  }
}
