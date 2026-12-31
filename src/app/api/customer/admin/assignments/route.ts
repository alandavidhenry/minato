import { NextRequest, NextResponse } from 'next/server'

import { requireCompany } from '@/lib/access'
import {
  createAssignment,
  enrollMatchingUsersForAssignment,
  getAssignmentByTemplateAndCompany,
  getAssignmentsForCompany
} from '@/lib/assignments'
import { getAssignmentBlock } from '@/lib/company-risk-assessments'
import { getAssignableTemplate } from '@/lib/company-template-access'
import { isValidRecurrenceMonths } from '@/lib/completion-validity'
import { sendAssignmentNotification } from '@/lib/email'
import { getUsersByCompany, resolveEmailRecipients } from '@/lib/user-database'

export async function GET() {
  const access = await requireCompany('completions:view')
  if (access.response) return access.response
  const { companyId } = access

  try {
    const assignments = await getAssignmentsForCompany(companyId)
    return NextResponse.json({ assignments })
  } catch (error) {
    console.error('Error fetching company assignments:', error)
    return NextResponse.json(
      { error: 'Failed to fetch assignments' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  const access = await requireCompany('ra:approve')
  if (access.response) return access.response
  const { companyId } = access

  try {
    const body = await request.json()
    const {
      templateId,
      dueDate,
      targetJobRoles,
      autoEnroll,
      recurrenceMonths
    } = body as {
      templateId?: string
      dueDate?: string
      targetJobRoles?: string[]
      autoEnroll?: boolean
      recurrenceMonths?: number | null
    }

    if (!templateId) {
      return NextResponse.json(
        { error: 'Missing required field: templateId' },
        { status: 400 }
      )
    }

    if (
      recurrenceMonths !== undefined &&
      recurrenceMonths !== null &&
      !isValidRecurrenceMonths(recurrenceMonths)
    ) {
      return NextResponse.json(
        { error: 'recurrenceMonths must be a whole number of months (1-120)' },
        { status: 400 }
      )
    }

    // Only templates the company created
    const template = await getAssignableTemplate(templateId, access)
    if (!template) {
      return NextResponse.json({ error: 'Template not found' }, { status: 400 })
    }
    const block = getAssignmentBlock(template)
    if (block) {
      return NextResponse.json({ error: block }, { status: 409 })
    }
    const currentVersion = template.version

    const existing = await getAssignmentByTemplateAndCompany(
      templateId,
      companyId,
      currentVersion
    )
    if (existing) {
      return NextResponse.json(
        { error: 'Template is already assigned to this company' },
        { status: 409 }
      )
    }

    const assignment = await createAssignment({
      templateId,
      customerCompanyId: companyId,
      dueDate,
      targetJobRoles,
      templateVersion: currentVersion,
      autoEnroll,
      recurrenceMonths
    })

    if (!assignment) {
      return NextResponse.json(
        { error: 'Failed to create assignment' },
        { status: 500 }
      )
    }

    if (assignment.autoEnroll) {
      await enrollMatchingUsersForAssignment(assignment)
    }

    // Fire-and-forget — email errors must not affect the API response
    const roles = targetJobRoles ?? null
    Promise.resolve()
      .then(async () => {
        const users = await getUsersByCompany(companyId).then((list) =>
          list.filter((u) => {
            if (!roles || roles.length === 0) return true
            if (!u.jobRole) return true
            return roles.includes(u.jobRole)
          })
        )
        if (users.length === 0) return
        const recipients = await resolveEmailRecipients(users)
        if (recipients.length === 0) return
        return sendAssignmentNotification(
          recipients,
          template.title,
          assignment.dueDate,
          process.env.BETTER_AUTH_URL ?? ''
        )
      })
      .catch((err: unknown) => {
        console.error('Assignment notification error:', err)
      })

    return NextResponse.json({ assignment })
  } catch (error) {
    console.error('Error creating company assignment:', error)
    return NextResponse.json(
      { error: 'Failed to create assignment' },
      { status: 500 }
    )
  }
}
