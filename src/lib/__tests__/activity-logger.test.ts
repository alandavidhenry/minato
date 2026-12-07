import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ActivityType, getActivityLogs, logActivity } from '../activity-logger'

const { mockActivityLog } = vi.hoisted(() => ({
  mockActivityLog: {
    create: vi.fn(),
    findMany: vi.fn()
  }
}))

vi.mock('@/lib/prisma', () => ({
  default: { activityLog: mockActivityLog }
}))

const row = (overrides: Record<string, unknown> = {}) => ({
  id: 'log-1',
  userId: 'user-1',
  userName: 'Alice',
  fileName: 'doc.pdf',
  activityType: ActivityType.VIEW,
  ipAddress: '127.0.0.1',
  timestamp: new Date('2024-06-01T10:00:00.000Z'),
  ...overrides
})

beforeEach(() => {
  vi.clearAllMocks()
  mockActivityLog.findMany.mockResolvedValue([])
})

describe('logActivity', () => {
  const baseActivity = {
    userId: 'user-1',
    userName: 'Alice',
    fileName: 'report.pdf',
    activityType: ActivityType.UPLOAD
  }

  it('creates a row and returns the logged activity', async () => {
    mockActivityLog.create.mockResolvedValue(
      row({
        id: 'new-id',
        fileName: 'report.pdf',
        activityType: ActivityType.UPLOAD,
        ipAddress: ''
      })
    )

    const result = await logActivity(baseActivity)

    expect(mockActivityLog.create).toHaveBeenCalledWith({
      data: {
        userId: 'user-1',
        userName: 'Alice',
        fileName: 'report.pdf',
        activityType: ActivityType.UPLOAD,
        ipAddress: ''
      }
    })
    expect(result).toEqual({
      id: 'new-id',
      userId: 'user-1',
      userName: 'Alice',
      fileName: 'report.pdf',
      activityType: ActivityType.UPLOAD,
      timestamp: '2024-06-01T10:00:00.000Z'
    })
  })

  it('stores the supplied ipAddress', async () => {
    mockActivityLog.create.mockResolvedValue(row())
    await logActivity({ ...baseActivity, ipAddress: '10.0.0.5' })
    expect(mockActivityLog.create.mock.calls[0][0].data.ipAddress).toBe(
      '10.0.0.5'
    )
  })

  it('falls back to unknown-user when userId is empty', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    mockActivityLog.create.mockResolvedValue(row({ userId: 'unknown-user' }))

    await logActivity({ ...baseActivity, userId: '' })

    expect(mockActivityLog.create.mock.calls[0][0].data.userId).toBe(
      'unknown-user'
    )
    expect(errorSpy).toHaveBeenCalledWith('Missing userId in activity log')
    errorSpy.mockRestore()
  })

  it('returns null when the write fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    mockActivityLog.create.mockRejectedValue(new Error('db down'))

    await expect(logActivity(baseActivity)).resolves.toBeNull()
    errorSpy.mockRestore()
  })
})

describe('getActivityLogs', () => {
  it('returns an empty array when no logs exist', async () => {
    await expect(getActivityLogs()).resolves.toEqual([])
  })

  it('maps rows to ActivityLog objects with ISO timestamps', async () => {
    mockActivityLog.findMany.mockResolvedValue([row()])

    const logs = await getActivityLogs()

    expect(logs).toEqual([
      {
        id: 'log-1',
        userId: 'user-1',
        userName: 'Alice',
        fileName: 'doc.pdf',
        activityType: ActivityType.VIEW,
        timestamp: '2024-06-01T10:00:00.000Z',
        ipAddress: '127.0.0.1'
      }
    ])
  })

  it('orders by timestamp, newest first', async () => {
    await getActivityLogs()
    expect(mockActivityLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: { timestamp: 'desc' } })
    )
  })

  it('passes no where clause when there are no filters', async () => {
    await getActivityLogs()
    expect(mockActivityLog.findMany.mock.calls[0][0].where).toEqual({})
  })

  it('filters by userId', async () => {
    await getActivityLogs({ userId: 'user-1' })
    expect(mockActivityLog.findMany.mock.calls[0][0].where).toEqual({
      userId: 'user-1'
    })
  })

  it('filters by multiple userIds', async () => {
    await getActivityLogs({ userIds: ['user-1', 'user-2'] })
    expect(mockActivityLog.findMany.mock.calls[0][0].where).toEqual({
      userId: { in: ['user-1', 'user-2'] }
    })
  })

  it('prefers userId over userIds when both are given', async () => {
    await getActivityLogs({ userId: 'user-1', userIds: ['user-2'] })
    expect(mockActivityLog.findMany.mock.calls[0][0].where).toEqual({
      userId: 'user-1'
    })
  })

  it('filters by date range', async () => {
    await getActivityLogs({
      startDate: '2024-01-01T00:00:00.000Z',
      endDate: '2024-01-31T23:59:59.999Z'
    })
    expect(mockActivityLog.findMany.mock.calls[0][0].where).toEqual({
      timestamp: {
        gte: new Date('2024-01-01T00:00:00.000Z'),
        lte: new Date('2024-01-31T23:59:59.999Z')
      }
    })
  })

  it('applies only the start bound when endDate is absent', async () => {
    await getActivityLogs({ startDate: '2024-01-01T00:00:00.000Z' })
    expect(mockActivityLog.findMany.mock.calls[0][0].where).toEqual({
      timestamp: { gte: new Date('2024-01-01T00:00:00.000Z') }
    })
  })

  it('combines userId and date filters', async () => {
    await getActivityLogs({
      userId: 'user-1',
      startDate: '2024-01-01T00:00:00.000Z'
    })
    expect(mockActivityLog.findMany.mock.calls[0][0].where).toEqual({
      userId: 'user-1',
      timestamp: { gte: new Date('2024-01-01T00:00:00.000Z') }
    })
  })

  it('returns an empty array when the query throws', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    mockActivityLog.findMany.mockRejectedValue(new Error('fail'))

    await expect(getActivityLogs()).resolves.toEqual([])
    errorSpy.mockRestore()
  })
})
