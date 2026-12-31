import { NextRequest, NextResponse } from 'next/server'

import {
  sendAssignmentNotification,
  sendReminderNotification,
  sendTemplateReviewReminder
} from '@/lib/email'
import prisma from '@/lib/prisma'
import { deleteExpiredRateLimits } from '@/lib/rate-limit'
import { getAssignmentsNeedingReminders } from '@/lib/reminders'
import { renewExpiringCompletions } from '@/lib/renewals'
import { deleteAbandonedSignUps } from '@/lib/sign-up'
import {
  getTemplatesNeedingReviewReminders,
  type ReviewReminderTarget
} from '@/lib/template-reviews'

// A suspended company hears nothing about its own templates
async function withoutSuspendedCompanies(targets: ReviewReminderTarget[]) {
  const ids = targets
    .filter((t) => t.isCompanyTemplate)
    .map((t) => t.templateId)
  if (ids.length === 0) return targets

  const paused = await prisma.documentTemplate.findMany({
    where: { id: { in: ids }, ownerCompany: { status: 'suspended' } },
    select: { id: true }
  })
  const pausedIds = new Set(paused.map((t) => t.id))
  return targets.filter((t) => !pausedIds.has(t.templateId))
}

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET
  const auth = request.headers.get('authorization')

  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    // Open the next cycle for recurring sign-offs nearing expiry first, so the
    // fresh assignments are announced once and then follow the normal reminders
    const renewals = await renewExpiringCompletions(new Date())
    await Promise.all(
      renewals
        .filter((r) => r.recipients.length > 0)
        .map((r) =>
          sendAssignmentNotification(
            r.recipients,
            r.templateTitle,
            r.dueDate,
            process.env.BETTER_AUTH_URL ?? ''
          )
        )
    )

    const targets = await getAssignmentsNeedingReminders(new Date())

    await Promise.all(
      targets.map((target) =>
        sendReminderNotification(
          target.recipients,
          target.assignment.templateTitle,
          target.assignment.dueDate,
          target.assignment.isOverdue,
          process.env.BETTER_AUTH_URL ?? ''
        )
      )
    )

    if (targets.length > 0) {
      await prisma.assignment.updateMany({
        where: { id: { in: targets.map((t) => t.assignment.id) } },
        data: { lastReminderSentAt: new Date() }
      })
    }

    const reviewTargets = await withoutSuspendedCompanies(
      await getTemplatesNeedingReviewReminders(new Date())
    )
    await Promise.all(
      reviewTargets.map((t) =>
        sendTemplateReviewReminder(
          t.recipients,
          t.templateTitle,
          t.reviewDueAt,
          process.env.BETTER_AUTH_URL ?? '',
          t.reviewPath
        )
      )
    )

    if (reviewTargets.length > 0) {
      await prisma.documentTemplate.updateMany({
        where: { id: { in: reviewTargets.map((t) => t.templateId) } },
        data: { lastReviewReminderAt: new Date() }
      })
    }

    await deleteExpiredRateLimits()
    const signUpsRemoved = await deleteAbandonedSignUps()

    const sent = targets.reduce((sum, t) => sum + t.recipients.length, 0)
    return NextResponse.json({
      sent,
      renewed: renewals.length,
      reviewReminders: reviewTargets.length,
      signUpsRemoved
    })
  } catch (error) {
    console.error('Reminder cron error:', error)
    return NextResponse.json(
      { error: 'Failed to send reminders' },
      { status: 500 }
    )
  }
}
