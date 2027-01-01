import { NextRequest, NextResponse } from 'next/server'

import { requireCompany } from '@/lib/access'
import { logActivity } from '@/lib/activity-logger'
import { enrollUserInMatchingAssignments } from '@/lib/assignments'
import { checkUserChange, type UserChange } from '@/lib/company-user-rules'
import {
  asObject,
  findCompanyUser,
  getKioskReports,
  INVALID,
  isValidLineManager,
  parseName,
  parseOptionalText,
  toActor
} from '@/lib/company-users'
import prisma from '@/lib/prisma'
import { ActivityType } from '@/types/activity-log'
import { normaliseCompanyPermissions } from '@/types/company-permissions'
import { UserRole } from '@/types/rbac'

const FIELDS = [
  'displayName',
  'jobRole',
  'lineManagerId',
  'role',
  'companyPermissions',
  'deactivated'
]

function fail(error: string, status = 400) {
  return NextResponse.json({ error }, { status })
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireCompany('users:manage')
  if (access.response) return access.response
  const { companyId } = access

  try {
    const { id } = await params
    const body = asObject(await request.json().catch(() => null))
    if (!body || Object.keys(body).some((key) => !FIELDS.includes(key))) {
      return fail(INVALID)
    }

    const target = await findCompanyUser(companyId, id)
    if (!target) return fail('User not found', 404)

    const { role, companyPermissions, deactivated } = body
    if ('deactivated' in body && typeof deactivated !== 'boolean') {
      return fail(INVALID)
    }

    const change: UserChange = {
      ...('role' in body && { role }),
      ...('companyPermissions' in body && { companyPermissions }),
      ...('deactivated' in body && { deactivated: deactivated as boolean })
    }
    const refused = checkUserChange(toActor(access), target, change)
    if (refused) {
      return fail(refused, refused.startsWith('Invalid') ? 400 : 403)
    }

    const data: {
      displayName?: string
      jobRole?: string | null
      lineManagerId?: string | null
      role?: string
      companyPermissions?: string[]
      deactivatedAt?: Date | null
    } = {}

    if ('displayName' in body) {
      const displayName = parseName(body.displayName)
      if (!displayName) return fail('Enter a name of up to 100 characters')
      data.displayName = displayName
    }
    if ('jobRole' in body) {
      const jobRole = parseOptionalText(body.jobRole)
      if (jobRole === undefined) return fail('Job role is too long')
      data.jobRole = jobRole
    }
    if ('lineManagerId' in body) {
      const lineManagerId = parseOptionalText(body.lineManagerId)
      if (lineManagerId === undefined) return fail(INVALID)
      if (!lineManagerId && !target.email) {
        return fail('Choose a line manager for someone without an email')
      }
      if (
        lineManagerId &&
        (lineManagerId === id ||
          !(await isValidLineManager(companyId, lineManagerId)))
      ) {
        return fail('Choose a line manager from your company who has an email')
      }
      data.lineManagerId = lineManagerId
    }
    if ('role' in body) data.role = role as string
    if ('companyPermissions' in body) {
      data.companyPermissions = normaliseCompanyPermissions(companyPermissions)
    }
    if (
      !target.email &&
      ((data.role && data.role !== UserRole.CUSTOMER_USER) ||
        (data.companyPermissions?.length ?? 0) > 0)
    ) {
      return fail('Someone without an email cannot be given access')
    }

    const wasDeactivated = target.deactivatedAt !== null
    const stateChanges =
      typeof deactivated === 'boolean' && deactivated !== wasDeactivated
    if (stateChanges && deactivated) {
      const reports = await getKioskReports(id)
      if (reports.length > 0) {
        return fail(
          `Choose another line manager first for: ${reports.join(', ')}`,
          409
        )
      }
    }
    if (stateChanges) data.deactivatedAt = deactivated ? new Date() : null

    const update = prisma.user.update({ where: { id }, data })
    if (stateChanges && deactivated) {
      // Signed out at once, and no outstanding link can set a password
      await prisma.$transaction([
        update,
        prisma.session.deleteMany({ where: { userId: id } }),
        ...(target.email
          ? [
              prisma.passwordReset.deleteMany({
                where: { email: target.email }
              })
            ]
          : [])
      ])
    } else {
      await update
    }

    // Reactivating catches up on anything assigned while they were away
    const jobRole = data.jobRole === undefined ? target.jobRole : data.jobRole
    if (jobRole !== target.jobRole || (stateChanges && !deactivated)) {
      await enrollUserInMatchingAssignments(id, companyId, jobRole)
    }

    const log = (activityType: ActivityType) =>
      logActivity({
        userId: access.user.id,
        userName: access.user.name,
        fileName: data.displayName ?? target.displayName,
        activityType,
        companyId
      })
    if (stateChanges) {
      await log(
        deactivated
          ? ActivityType.USER_DEACTIVATED
          : ActivityType.USER_REACTIVATED
      )
    }
    if (Object.keys(body).some((key) => key !== 'deactivated')) {
      await log(ActivityType.USER_UPDATED)
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error updating company user:', error)
    return fail('Failed to update user', 500)
  }
}
