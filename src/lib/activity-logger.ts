import type { Prisma } from '@/generated/prisma/client'
import prisma from '@/lib/prisma'

export enum ActivityType {
  VIEW = 'view',
  DOWNLOAD = 'download',
  UPLOAD = 'upload',
  NEW_VERSION = 'new_version',
  RENAME = 'rename',
  DELETE = 'delete',
  MOVE = 'move'
}

export interface ActivityLog {
  id: string
  userId: string
  userName: string
  fileName: string
  activityType: ActivityType
  timestamp: string
  ipAddress?: string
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
        ipAddress: activity.ipAddress ?? ''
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
  userIds?: string[]
  startDate?: string
  endDate?: string
}

function buildWhere(filters: ActivityLogFilters): Prisma.ActivityLogWhereInput {
  const where: Prisma.ActivityLogWhereInput = {}

  if (filters.userId) {
    where.userId = filters.userId
  } else if (filters.userIds && filters.userIds.length > 0) {
    where.userId = { in: filters.userIds }
  }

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
