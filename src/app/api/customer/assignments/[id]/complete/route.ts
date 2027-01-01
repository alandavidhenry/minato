// src/app/api/customer/assignments/[id]/complete/route.ts
import { BlobServiceClient } from '@azure/storage-blob'
import { NextRequest, NextResponse } from 'next/server'

import { requireSigner } from '@/lib/access'
import { getAssignmentWithTemplate } from '@/lib/assignments'
import {
  createCompletionRecord,
  updateCompletionBlobPath
} from '@/lib/completion-records'
import { getCustomerCompanyById } from '@/lib/customer-companies'
import { getDocumentTemplateById } from '@/lib/document-templates'
import { getForeignFileFields, isOwnSubmission } from '@/lib/file-access'
import { isFieldVisible } from '@/lib/form-schema-utils'
import {
  getMissingRequiredFields,
  getVisibleFormData
} from '@/lib/form-validation'
import { generateCompletionPDF } from '@/lib/pdf/completion-pdf'
import { getSigningBlock } from '@/lib/risk-assessment-view'
import { isValidSignatureDataUrl } from '@/lib/signature'
import { verifyPasswordById } from '@/lib/user-database'
import { generateVersionId } from '@/lib/version-manager'
import type { ComprehensionQuestion } from '@/types/comprehension-question'

function sanitizeFilename(title: string): string {
  return title.replace(/[/\\:*?"<>|]/g, '-').trim()
}

function getRequestIp(request: NextRequest): string | null {
  const forwardedFor = request.headers.get('x-forwarded-for')
  if (forwardedFor) return forwardedFor.split(',')[0].trim()
  return request.headers.get('x-real-ip')
}

async function uploadPdfToBlob(
  recordId: string,
  buffer: Buffer,
  companyFolderPath: string | null,
  templateTitle: string
): Promise<string> {
  const blobServiceClient = BlobServiceClient.fromConnectionString(
    process.env.AZURE_STORAGE_CONNECTION_STRING!
  )
  const containerClient = blobServiceClient.getContainerClient(
    process.env.AZURE_STORAGE_CONTAINER_NAME!
  )

  // Store in the company's Completed Forms folder so it appears in My Files.
  // Always use a versioned filename so re-completions group as new versions.
  // Fall back to the internal completions path if no company folder is set.
  const blobPath = companyFolderPath
    ? `${companyFolderPath}/Completed Forms/${sanitizeFilename(templateTitle)}_v_${generateVersionId()}.pdf`
    : `completions/${recordId}.pdf`

  const blockBlobClient = containerClient.getBlockBlobClient(blobPath)
  await blockBlobClient.uploadData(buffer, {
    blobHTTPHeaders: { blobContentType: 'application/pdf' }
  })
  return blobPath
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await requireSigner()
  if (access.response) return access.response

  const customerCompanyId = access.companyId
  const userId = access.user.id
  const signerName = access.user.name ?? 'Unknown'
  const signerEmail = access.user.email ?? ''

  try {
    const { id: assignmentId } = await params

    const assignment = await getAssignmentWithTemplate(assignmentId)

    // An individual assignment must also belong to the signed-in user
    if (
      !assignment ||
      assignment.customerCompanyId !== customerCompanyId ||
      (assignment.userId && assignment.userId !== userId)
    ) {
      return NextResponse.json(
        { error: 'Assignment not found.' },
        { status: 404 }
      )
    }

    const body = await request.json().catch(() => ({}))

    const notSignable = getSigningBlock(
      assignment.template,
      body.templateVersion
    )
    if (notSignable) {
      return NextResponse.json(notSignable, { status: 409 })
    }

    const formData: Record<string, unknown> = body.formData ?? {}
    const submittedAnswers: { id: string; answer: string }[] =
      body.answers ?? []
    const declarationName: string = (body.declarationName ?? '').trim()
    const signatureDataUrl: unknown = body.signatureDataUrl
    const currentPassword: string = body.currentPassword ?? ''
    const submission: {
      blobPath?: string
      originalBlobPath?: string | null
      fileName?: string
    } = body.submission ?? {}

    if (!declarationName) {
      return NextResponse.json(
        { error: 'Declaration name is required.' },
        { status: 400 }
      )
    }

    if (!isValidSignatureDataUrl(signatureDataUrl)) {
      return NextResponse.json(
        { error: 'A signature is required to sign this document.' },
        { status: 400 }
      )
    }

    if (!currentPassword) {
      return NextResponse.json(
        {
          error: 'Please confirm your password to sign this document.',
          passwordError: true
        },
        { status: 400 }
      )
    }

    const passwordValid = await verifyPasswordById(userId, currentPassword)
    if (!passwordValid) {
      return NextResponse.json(
        { error: 'Incorrect password.', passwordError: true },
        { status: 400 }
      )
    }

    const isFillAndReturn =
      assignment.template.sourceType === 'upload' &&
      assignment.template.uploadMode === 'fill-and-return'

    if (isFillAndReturn && (!submission.blobPath || !submission.fileName)) {
      return NextResponse.json(
        {
          error:
            'Please upload your completed copy of the document before signing.'
        },
        { status: 400 }
      )
    }

    const sessionName = (access.user.name ?? '').trim()
    if (
      sessionName &&
      declarationName.toLowerCase() !== sessionName.toLowerCase()
    ) {
      return NextResponse.json(
        {
          error: 'Declaration name must match your account name.',
          nameError: true
        },
        { status: 400 }
      )
    }

    // Validate comprehension answers — fetch full template to get correct answers
    const templateRecord = await getDocumentTemplateById(assignment.templateId)
    const questions =
      (templateRecord?.questions as ComprehensionQuestion[] | null) ?? []

    if (questions.length > 0) {
      const failedQuestionIds = questions
        .filter((q) => {
          const submitted = submittedAnswers.find((a) => a.id === q.id)
          if (!submitted) return true
          return (
            submitted.answer.trim().toLowerCase() !==
            q.answer.trim().toLowerCase()
          )
        })
        .map((q) => q.id)

      if (failedQuestionIds.length > 0) {
        return NextResponse.json(
          {
            error: 'Incorrect answers to comprehension questions.',
            failedQuestionIds
          },
          { status: 400 }
        )
      }
    }

    // Validate required fields defined in the template's form schema,
    // skipping fields whose condition is not met (they were hidden from the customer)
    const schema = assignment.template.formSchema ?? []
    const missingFields = getMissingRequiredFields(schema, formData)

    if (missingFields.length > 0) {
      return NextResponse.json(
        { error: `Required fields missing: ${missingFields.join(', ')}` },
        { status: 400 }
      )
    }

    const foreignFiles = getForeignFileFields(
      schema,
      formData,
      assignmentId,
      userId
    )
    if (foreignFiles.length > 0) {
      return NextResponse.json(
        { error: `Invalid file for: ${foreignFiles.join(', ')}` },
        { status: 400 }
      )
    }

    // The returned copy must be one this signer uploaded for this assignment
    if (isFillAndReturn) {
      const { blobPath, originalBlobPath } = submission
      const paths =
        originalBlobPath === undefined || originalBlobPath === null
          ? [blobPath]
          : [blobPath, originalBlobPath]
      if (!paths.every((p) => isOwnSubmission(p, assignmentId, userId))) {
        return NextResponse.json(
          { error: 'Invalid document path' },
          { status: 400 }
        )
      }
    }

    // Only persist values for visible, non-section fields (hidden fields
    // were never shown; section fields have no value)
    const visibleFormData = getVisibleFormData(schema, formData)

    // Create the completion record first so it is always persisted
    const record = await createCompletionRecord({
      assignmentId,
      signedById: userId,
      formData:
        Object.keys(visibleFormData).length > 0 ? visibleFormData : undefined,
      signerIp: getRequestIp(request) ?? undefined,
      signerUserAgent: request.headers.get('user-agent') ?? undefined,
      ...(isFillAndReturn && {
        submittedBlobPath: submission.blobPath,
        submittedOriginalBlobPath: submission.originalBlobPath ?? undefined,
        submittedFileName: submission.fileName
      })
    })

    if (!record) {
      return NextResponse.json(
        { error: 'Failed to record completion' },
        { status: 500 }
      )
    }

    // Generate and upload PDF; non-fatal if it fails
    try {
      const company = await getCustomerCompanyById(customerCompanyId)
      const visibleSchema = schema.filter((f) =>
        isFieldVisible(f, visibleFormData)
      )
      const pdfBuffer = await generateCompletionPDF({
        templateTitle: assignment.template.title,
        signerName,
        signerEmail,
        signedAt: new Date(record.signedAt),
        validUntil: record.validUntil ? new Date(record.validUntil) : null,
        templateReviewDueAt: templateRecord?.reviewDueAt
          ? new Date(templateRecord.reviewDueAt)
          : null,
        companyName: company?.name ?? 'Unknown Company',
        formSchema: visibleSchema,
        formData: visibleFormData,
        declarationName,
        signatureDataUrl,
        ...(assignment.template.sourceType === 'risk-assessment' &&
          assignment.template.riskAssessment && {
            riskAssessment: {
              content: assignment.template.riskAssessment,
              version: assignment.template.version,
              reviewDueAt: assignment.template.reviewDueAt
            }
          })
      })
      const blobPath = await uploadPdfToBlob(
        record.id,
        pdfBuffer,
        company?.folderPath ?? null,
        assignment.template.title
      )
      await updateCompletionBlobPath(record.id, blobPath)
      record.blobPath = blobPath
    } catch (pdfError) {
      console.error(
        'PDF generation failed (completion still recorded):',
        pdfError
      )
    }

    return NextResponse.json({ completion: record })
  } catch (error) {
    console.error('Error recording completion:', error)
    return NextResponse.json(
      { error: 'Failed to record completion' },
      { status: 500 }
    )
  }
}
