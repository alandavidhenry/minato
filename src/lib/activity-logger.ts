import type { Prisma } from '@/generated/prisma/client'
import prisma from '@/lib/prisma'
import { ActivityType, type ActivityLog } from '@/types/activity-log'

export { ActivityType }
export type { ActivityLog }

// Customers' own actions belong to their company without callers saying so
async function getUserCompanyId(userId: string): Promise<string | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { customerCompanyId: true }
  })
  return user?.customerCompanyId ?? null
}

export async function logActivity(
  activity: Omit<ActivityLog, 'id' | 'timestamp'>
) {
  try {
    const userId = activity.userId || 'unknown-user'

    if (!activity.userId) {
      console.error('Missing userId in activity log')
    }

    const row = await prisma.activityLog.create({
      data: {
        userId,
        userName: activity.userName,
        fileName: activity.fileName,
        activityType: activity.activityType,
        ipAddress: activity.ipAddress ?? '',
        companyId:
          activity.companyId === undefined
            ? await getUserCompanyId(userId)
            : activity.companyId
      }
    })

    return {
      id: row.id,
      ...activity,
      userId,
      timestamp: row.timestamp.toISOString()
    }
  } catch (error) {
    console.error('Error logging activity:', error)
    return null
  }
}

export interface ActivityLogFilters {
  userId?: string
  companyId?: string
  startDate?: string
  endDate?: string
}

function buildWhere(filters: ActivityLogFilters): Prisma.ActivityLogWhereInput {
  const where: Prisma.ActivityLogWhereInput = {}

  if (filters.userId) {
    where.userId = filters.userId
  }

  if (filters.companyId) where.companyId = filters.companyId

  if (filters.startDate || filters.endDate) {
    where.timestamp = {
      ...(filters.startDate && { gte: new Date(filters.startDate) }),
      ...(filters.endDate && { lte: new Date(filters.endDate) })
    }
  }

  return where
}

export async function getActivityLogs(
  filters?: ActivityLogFilters
): Promise<ActivityLog[]> {
  try {
    const rows = await prisma.activityLog.findMany({
      where: buildWhere(filters ?? {}),
      orderBy: { timestamp: 'desc' }
    })

    return rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      userName: row.userName,
      fileName: row.fileName,
      activityType: row.activityType as ActivityType,
      timestamp: row.timestamp.toISOString(),
      ipAddress: row.ipAddress
    }))
  } catch (error) {
    console.error('Error getting activity logs:', error)
    return []
  }
}
