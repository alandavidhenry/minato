import { NextRequest, NextResponse } from 'next/server'

import { requireCompany } from '@/lib/access'
import { createAssignmentsForNewVersion } from '@/lib/assignments'
import { getCompanyTemplate } from '@/lib/company-template-access'
import { publishNewTemplateVersion } from '@/lib/document-templates'
import { isAllowedTemplateBlobPath } from '@/lib/file-access'
import { notifyNewVersionAssignments } from '@/lib/version-notifications'
import type { DocumentTemplateCategory } from '@/types/document-template'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireCompany('admin')
  if (access.response) return access.response
  const { companyId } = access

  try {
    const { id } = await params

    const existing = await getCompanyTemplate(id, access)
    if (!existing) {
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

    if (
      updates.sourceType !== undefined &&
      updates.sourceType !== existing.sourceType
    ) {
      return NextResponse.json(
        { error: 'Invalid template type' },
        { status: 400 }
      )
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
      publishedBy: access.user.id,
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

    notifyNewVersionAssignments(newAssignments, template.title)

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
