import { NextRequest, NextResponse } from 'next/server'

import { createAssignmentsForNewVersion } from '@/lib/assignments'
import {
  getDocumentTemplateById,
  publishNewTemplateVersion
} from '@/lib/document-templates'
import { sendAssignmentNotification } from '@/lib/email'
import { isAllowedTemplateBlobPath } from '@/lib/file-access'
import { getServerSession } from '@/lib/session'
import {
  getUserById,
  getUsersByCompany,
  resolveEmailRecipients
} from '@/lib/user-database'
import type { DocumentTemplateCategory } from '@/types/document-template'
import { UserRole } from '@/types/rbac'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession()
  const roles = session?.user?.roles ?? []

  if (!roles.includes(UserRole.CUSTOMER_ADMIN)) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 })
  }

  const companyId = session?.user?.customerCompanyId
  if (!companyId) {
    return NextResponse.json({ error: 'No company assigned.' }, { status: 403 })
  }

  try {
    const { id } = await params

    const existing = await getDocumentTemplateById(id)
    if (!existing || existing.ownerCompanyId !== companyId) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 })
    }

    const previousVersion = existing.version

    // Parse optional content updates (body may be empty)
    let updates: Record<string, unknown> = {}
    try {
      updates = await request.json()
    } catch {
      // no body is fine
    }

    const changeReason =
      typeof updates.changeReason === 'string'
        ? updates.changeReason.trim()
        : ''
    if (!changeReason) {
      return NextResponse.json(
        { error: 'A reason for the change is required' },
        { status: 400 }
      )
    }

    const pathFields = [
      'sourceDocBlobPath',
      'sourceDocOriginalBlobPath',
      'blobPath'
    ] as const
    const pathsAllowed = pathFields.every((field) =>
      isAllowedTemplateBlobPath(updates[field], {
        companyId,
        current: existing[field]
      })
    )
    if (!pathsAllowed) {
      return NextResponse.json(
        { error: 'Invalid document path' },
        { status: 400 }
      )
    }

    const template = await publishNewTemplateVersion(id, {
      changeReason,
      publishedBy: session?.user?.id,
      title: updates.title as string | undefined,
      description: updates.description as string | undefined,
      blobPath: updates.blobPath as string | undefined,
      category: updates.category as DocumentTemplateCategory | undefined,
      ...('formSchema' in updates && {
        formSchema: updates.formSchema as never
      }),
      ...('questions' in updates && { questions: updates.questions as never }),
      sourceDocBlobPath: updates.sourceDocBlobPath as string | undefined,
      sourceDocOriginalBlobPath: updates.sourceDocOriginalBlobPath as
        string | undefined,
      sourceDocFileName: updates.sourceDocFileName as string | undefined
    })

    if (!template) {
      return NextResponse.json(
        { error: 'Failed to publish new version' },
        { status: 500 }
      )
    }

    const newVersion = template.version
    const newAssignments = await createAssignmentsForNewVersion(id, newVersion)

    // Fire-and-forget notifications for each new assignment
    Promise.all(
      newAssignments.map(async (assignment) => {
        const roles = Array.isArray(assignment.targetJobRoles)
          ? assignment.targetJobRoles
          : null
        const users = assignment.userId
          ? await getUserById(assignment.userId).then((u) => (u ? [u] : []))
          : await getUsersByCompany(assignment.customerCompanyId).then((list) =>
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
    ).catch((err: unknown) => {
      console.error('Version publish notification error:', err)
    })

    return NextResponse.json({
      template,
      previousVersion,
      newVersion,
      assignmentsCreated: newAssignments.length
    })
  } catch (error) {
    console.error('Error publishing new template version:', error)
    return NextResponse.json(
      { error: 'Failed to publish new template version' },
      { status: 500 }
    )
  }
}
