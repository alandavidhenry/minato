import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  sendApprovalRequest,
  sendApprovalReturned,
  sendAssignmentNotification,
  sendReminderNotification,
  sendUserInvitation
} from '../email'

const { mockBeginSend, mockPollUntilDone } = vi.hoisted(() => ({
  mockBeginSend: vi.fn(),
  mockPollUntilDone: vi.fn()
}))

vi.mock('@azure/communication-email', () => ({
  EmailClient: class {
    beginSend = mockBeginSend
  }
}))

beforeEach(() => {
  vi.clearAllMocks()
  mockPollUntilDone.mockResolvedValue(undefined)
  mockBeginSend.mockResolvedValue({ pollUntilDone: mockPollUntilDone })
  process.env.AZURE_COMMUNICATION_CONNECTION_STRING =
    'endpoint=https://test;accesskey=abc'
  process.env.ACS_SENDER_ADDRESS = 'noreply@test.com'
})

describe('approval emails', () => {
  const ALEX = { email: 'alex@test.com', name: 'Alex' }
  const LINK = 'http://localhost:3000/customer/admin/risk-assessments/ra1'
  const sent = () => mockBeginSend.mock.calls[0][0].content

  it('asks an approver to check the risk assessment', async () => {
    await sendApprovalRequest([ALEX], 'Ladders', 'Sam Lee', LINK)
    expect(sent().subject).toBe('Approval needed: Ladders')
    expect(sent().html).toContain('Sam Lee')
    expect(sent().html).toContain(LINK)
  })

  it('passes on the comment without trusting it as HTML', async () => {
    await sendApprovalReturned(ALEX, 'Ladders', 'Sam', '<b>Add LPG</b>', LINK)
    expect(sent().subject).toBe('Changes needed: Ladders')
    expect(sent().html).toContain('&lt;b&gt;Add LPG&lt;/b&gt;')
  })
})

describe('sendAssignmentNotification', () => {
  it('sends nothing when recipients list is empty', async () => {
    await sendAssignmentNotification(
      [],
      'Safety Checklist',
      null,
      'http://localhost:3000'
    )
    expect(mockBeginSend).not.toHaveBeenCalled()
  })

  it('sends one email per recipient', async () => {
    await sendAssignmentNotification(
      [
        { email: 'user1@test.com', name: 'User One' },
        { email: 'user2@test.com', name: 'User Two' }
      ],
      'Safety Checklist',
      null,
      'http://localhost:3000'
    )
    expect(mockBeginSend).toHaveBeenCalledTimes(2)
    expect(mockPollUntilDone).toHaveBeenCalledTimes(2)
  })

  it('includes template title in email subject', async () => {
    await sendAssignmentNotification(
      [{ email: 'user@test.com', name: 'User' }],
      'Farmyard Safety Checklist',
      null,
      'http://localhost:3000'
    )
    expect(mockBeginSend).toHaveBeenCalledWith(
      expect.objectContaining({
        content: expect.objectContaining({
          subject: 'New document assigned: Farmyard Safety Checklist'
        })
      })
    )
  })

  it('includes formatted due date in email body when provided', async () => {
    await sendAssignmentNotification(
      [{ email: 'user@test.com', name: 'User' }],
      'Safety Checklist',
      '2026-06-30T00:00:00.000Z',
      'http://localhost:3000'
    )
    const html = mockBeginSend.mock.calls[0][0].content.html as string
    expect(html).toContain('30/06/2026')
  })

  it('omits due date line when dueDate is null', async () => {
    await sendAssignmentNotification(
      [{ email: 'user@test.com', name: 'User' }],
      'Safety Checklist',
      null,
      'http://localhost:3000'
    )
    const html = mockBeginSend.mock.calls[0][0].content.html as string
    expect(html).not.toContain('Due date:')
  })

  it('includes link to customer documents page', async () => {
    await sendAssignmentNotification(
      [{ email: 'user@test.com', name: 'User' }],
      'Safety Checklist',
      null,
      'https://portal.example.com'
    )
    const html = mockBeginSend.mock.calls[0][0].content.html as string
    expect(html).toContain('https://portal.example.com/customer/documents')
  })

  it('sends to correct recipient address', async () => {
    await sendAssignmentNotification(
      [{ email: 'alice@company.com', name: 'Alice' }],
      'Safety Checklist',
      null,
      'http://localhost:3000'
    )
    expect(mockBeginSend).toHaveBeenCalledWith(
      expect.objectContaining({
        recipients: {
          to: [{ address: 'alice@company.com', displayName: 'Alice' }]
        }
      })
    )
  })

  it('throws when ACS send fails', async () => {
    mockBeginSend.mockRejectedValueOnce(new Error('ACS error'))
    await expect(
      sendAssignmentNotification(
        [{ email: 'user@test.com', name: 'User' }],
        'Safety Checklist',
        null,
        'http://localhost:3000'
      )
    ).rejects.toThrow('ACS error')
  })
})

describe('sendReminderNotification', () => {
  it('sends nothing when recipients list is empty', async () => {
    await sendReminderNotification(
      [],
      'Safety Checklist',
      '2026-06-10T00:00:00.000Z',
      false,
      'http://localhost:3000'
    )
    expect(mockBeginSend).not.toHaveBeenCalled()
  })

  it('uses "Reminder" subject when not overdue', async () => {
    await sendReminderNotification(
      [{ email: 'user@test.com', name: 'User' }],
      'Farmyard Safety',
      '2026-06-10T00:00:00.000Z',
      false,
      'http://localhost:3000'
    )
    const subject = mockBeginSend.mock.calls[0][0].content.subject as string
    expect(subject).toMatch(/^Reminder:/)
    expect(subject).toContain('Farmyard Safety')
  })

  it('uses "Overdue" subject when overdue', async () => {
    await sendReminderNotification(
      [{ email: 'user@test.com', name: 'User' }],
      'Farmyard Safety',
      '2026-06-03T00:00:00.000Z',
      true,
      'http://localhost:3000'
    )
    const subject = mockBeginSend.mock.calls[0][0].content.subject as string
    expect(subject).toMatch(/^Overdue:/)
  })

  it('includes formatted due date in body', async () => {
    await sendReminderNotification(
      [{ email: 'user@test.com', name: 'User' }],
      'Safety Checklist',
      '2026-06-10T00:00:00.000Z',
      false,
      'http://localhost:3000'
    )
    const html = mockBeginSend.mock.calls[0][0].content.html as string
    expect(html).toContain('10/06/2026')
  })

  it('sends one email per recipient', async () => {
    await sendReminderNotification(
      [
        { email: 'u1@test.com', name: 'One' },
        { email: 'u2@test.com', name: 'Two' }
      ],
      'Safety Checklist',
      '2026-06-10T00:00:00.000Z',
      false,
      'http://localhost:3000'
    )
    expect(mockBeginSend).toHaveBeenCalledTimes(2)
  })
})

describe('names typed by customers', () => {
  const NAME = '<a href="https://evil.test">Click</a>'
  const ESCAPED = '&lt;a href=&quot;https://evil.test&quot;&gt;Click&lt;/a&gt;'

  it('are escaped in assignment emails', async () => {
    await sendAssignmentNotification(
      [{ email: 'u@test.com', name: NAME }],
      NAME,
      null,
      'http://localhost:3000'
    )
    const { html } = mockBeginSend.mock.calls[0][0].content
    expect(html).not.toContain(NAME)
    expect(html.split(ESCAPED)).toHaveLength(3)
  })

  it('are escaped in invitations, which carry the link', async () => {
    await sendUserInvitation(
      { email: 'u@test.com', name: NAME },
      NAME,
      'http://localhost:3000/auth/reset-password?token=t&invite=1'
    )
    const { html } = mockBeginSend.mock.calls[0][0].content
    expect(html).not.toContain(NAME)
    expect(html.split(ESCAPED)).toHaveLength(3)
    expect(html).toContain('token=t&amp;invite=1')
  })
})
