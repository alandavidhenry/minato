import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { GET as cronReminders } from '../cron/reminders/route'

// ---------------------------------------------------------------------------
// Module mocks
// ---------------------------------------------------------------------------

const { mockGetAssignmentsNeedingReminders } = vi.hoisted(() => ({
  mockGetAssignmentsNeedingReminders: vi.fn()
}))
vi.mock('@/lib/reminders', () => ({
  getAssignmentsNeedingReminders: mockGetAssignmentsNeedingReminders
}))

const { mockRenewExpiringCompletions } = vi.hoisted(() => ({
  mockRenewExpiringCompletions: vi.fn()
}))
vi.mock('@/lib/renewals', () => ({
  renewExpiringCompletions: mockRenewExpiringCompletions
}))

const { mockGetReviewReminders } = vi.hoisted(() => ({
  mockGetReviewReminders: vi.fn()
}))
vi.mock('@/lib/template-reviews', () => ({
  getTemplatesNeedingReviewReminders: mockGetReviewReminders
}))

const { mockSendReviewReminder } = vi.hoisted(() => ({
  mockSendReviewReminder: vi.fn()
}))

const { mockSendAssignmentNotification } = vi.hoisted(() => ({
  mockSendAssignmentNotification: vi.fn()
}))

const { mockSendReminderNotification } = vi.hoisted(() => ({
  mockSendReminderNotification: vi.fn()
}))
vi.mock('@/lib/email', () => ({
  sendReminderNotification: mockSendReminderNotification,
  sendTemplateReviewReminder: mockSendReviewReminder,
  sendAssignmentNotification: mockSendAssignmentNotification
}))

const { mockDeleteRateLimits, mockDeleteSignUps } = vi.hoisted(() => ({
  mockDeleteRateLimits: vi.fn(),
  mockDeleteSignUps: vi.fn(async () => 2)
}))
vi.mock('@/lib/rate-limit', () => ({
  deleteExpiredRateLimits: mockDeleteRateLimits
}))
vi.mock('@/lib/sign-up', () => ({ deleteAbandonedSignUps: mockDeleteSignUps }))

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    assignment: { updateMany: vi.fn() },
    documentTemplate: { findMany: vi.fn(), updateMany: vi.fn() }
  }
}))
vi.mock('@/lib/prisma', () => ({ default: mockPrisma }))

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getRequest(authHeader?: string): NextRequest {
  return new NextRequest('http://localhost/api/cron/reminders', {
    headers: authHeader ? { authorization: authHeader } : {}
  })
}

const TARGET = {
  assignment: {
    id: 'assignment_1',
    templateTitle: 'Farmyard Safety',
    dueDate: '2026-06-10T00:00:00.000Z',
    isOverdue: false
  },
  recipients: [{ email: 'alice@co.com', name: 'Alice' }]
}

beforeEach(() => {
  vi.clearAllMocks()
  process.env.CRON_SECRET = 'test-secret'
  process.env.BETTER_AUTH_URL = 'https://portal.example.com'
  mockGetAssignmentsNeedingReminders.mockResolvedValue([])
  mockRenewExpiringCompletions.mockResolvedValue([])
  mockGetReviewReminders.mockResolvedValue([])
  mockSendReviewReminder.mockResolvedValue(undefined)
  mockSendAssignmentNotification.mockResolvedValue(undefined)
  mockSendReminderNotification.mockResolvedValue(undefined)
  mockPrisma.assignment.updateMany.mockResolvedValue({ count: 0 })
  mockPrisma.documentTemplate.updateMany.mockResolvedValue({ count: 0 })
  mockPrisma.documentTemplate.findMany.mockResolvedValue([])
})

// ---------------------------------------------------------------------------
// GET /api/cron/reminders
// ---------------------------------------------------------------------------

describe('GET /api/cron/reminders', () => {
  it('emails template review reminders and reports the count', async () => {
    mockGetReviewReminders.mockResolvedValue([
      {
        templateId: 't1',
        templateTitle: 'Fire Policy',
        reviewDueAt: '2026-10-29T00:00:00.000Z',
        isCompanyTemplate: false,
        reviewPath: '/admin/templates',
        recipients: [{ email: 'simon@h.com', name: 'Simon' }]
      }
    ])
    const res = await cronReminders(getRequest('Bearer test-secret'))
    expect(res.status).toBe(200)
    expect((await res.json()).reviewReminders).toBe(1)
    expect(mockPrisma.documentTemplate.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['t1'] } },
      data: { lastReviewReminderAt: expect.any(Date) }
    })
    expect(mockSendReviewReminder).toHaveBeenCalledWith(
      [{ email: 'simon@h.com', name: 'Simon' }],
      'Fire Policy',
      '2026-10-29T00:00:00.000Z',
      'https://portal.example.com',
      '/admin/templates'
    )
  })

  it('returns 401 when Authorization header is missing', async () => {
    const res = await cronReminders(getRequest())
    expect(res.status).toBe(401)
  })

  it('returns 401 when secret is wrong', async () => {
    const res = await cronReminders(getRequest('Bearer wrong-secret'))
    expect(res.status).toBe(401)
  })

  it('returns 401 when CRON_SECRET env var is not set', async () => {
    delete process.env.CRON_SECRET
    const res = await cronReminders(getRequest('Bearer test-secret'))
    expect(res.status).toBe(401)
  })

  it('returns 200 with sent count of 0 when no reminders needed', async () => {
    const res = await cronReminders(getRequest('Bearer test-secret'))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.sent).toBe(0)
    expect(mockPrisma.assignment.updateMany).not.toHaveBeenCalled()
  })

  it('sends reminders and returns correct sent count', async () => {
    mockGetAssignmentsNeedingReminders.mockResolvedValue([TARGET])
    const res = await cronReminders(getRequest('Bearer test-secret'))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.sent).toBe(1)
    expect(mockSendReminderNotification).toHaveBeenCalledWith(
      [{ email: 'alice@co.com', name: 'Alice' }],
      'Farmyard Safety',
      '2026-06-10T00:00:00.000Z',
      false,
      'https://portal.example.com'
    )
    expect(mockPrisma.assignment.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['assignment_1'] } },
      data: { lastReminderSentAt: expect.any(Date) }
    })
  })

  it('counts recipients across multiple targets', async () => {
    const target2 = {
      ...TARGET,
      assignment: { ...TARGET.assignment, id: 'assignment_2' },
      recipients: [
        { email: 'bob@co.com', name: 'Bob' },
        { email: 'carol@co.com', name: 'Carol' }
      ]
    }
    mockGetAssignmentsNeedingReminders.mockResolvedValue([TARGET, target2])
    const res = await cronReminders(getRequest('Bearer test-secret'))
    expect(res.status).toBe(200)
    expect((await res.json()).sent).toBe(3)
  })

  it('returns 500 when reminder fetch throws', async () => {
    mockGetAssignmentsNeedingReminders.mockRejectedValue(new Error('DB error'))
    const res = await cronReminders(getRequest('Bearer test-secret'))
    expect(res.status).toBe(500)
  })

  it('opens renewals before reminders, notifying only renewals with recipients', async () => {
    mockRenewExpiringCompletions.mockResolvedValue([
      {
        assignmentId: 'renewal_1',
        templateTitle: 'Fire Safety Briefing',
        dueDate: '2026-11-01T00:00:00.000Z',
        recipients: [{ email: 'alice@co.com', name: 'Alice' }]
      },
      {
        assignmentId: 'renewal_2',
        templateTitle: 'Manual Handling',
        dueDate: '2026-11-02T00:00:00.000Z',
        recipients: []
      }
    ])
    const res = await cronReminders(getRequest('Bearer test-secret'))
    expect(res.status).toBe(200)
    expect((await res.json()).renewed).toBe(2)
    expect(mockSendAssignmentNotification).toHaveBeenCalledTimes(1)
    expect(mockSendAssignmentNotification).toHaveBeenCalledWith(
      [{ email: 'alice@co.com', name: 'Alice' }],
      'Fire Safety Briefing',
      '2026-11-01T00:00:00.000Z',
      'https://portal.example.com'
    )
  })

  it('returns 500 when renewal processing throws', async () => {
    mockRenewExpiringCompletions.mockRejectedValue(new Error('DB error'))
    const res = await cronReminders(getRequest('Bearer test-secret'))
    expect(res.status).toBe(500)
  })
})

describe('suspended companies', () => {
  it('get no review reminders for their own templates', async () => {
    mockGetReviewReminders.mockResolvedValue([
      { templateId: 't1', isCompanyTemplate: true, recipients: [] }
    ])
    mockPrisma.documentTemplate.findMany.mockResolvedValue([{ id: 't1' }])
    const res = await cronReminders(getRequest('Bearer test-secret'))
    expect((await res.json()).reviewReminders).toBe(0)
    expect(mockSendReviewReminder).not.toHaveBeenCalled()
  })
})
