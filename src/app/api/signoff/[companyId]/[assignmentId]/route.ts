// src/app/api/signoff/[companyId]/[assignmentId]/route.ts
// Public endpoint — no authentication required.
// Accepts a workerId (must be a no-email user in this company) and records the
// completion exactly like the authenticated customer flow.
import { BlobServiceClient } from '@azure/storage-blob'
import { NextRequest, NextResponse } from 'next/server'

import { getAssignmentWithTemplate } from '@/lib/assignments'
import {
  createCompletionRecord,
  updateCompletionBlobPath
} from '@/lib/completion-records'
import { getCustomerCompanyById } from '@/lib/customer-companies'
import { getDocumentTemplateById } from '@/lib/document-templates'
import { getForeignFileFields } from '@/lib/file-access'
import { isFieldVisible } from '@/lib/form-schema-utils'
import {
  getMissingRequiredFields,
  getVisibleFormData
} from '@/lib/form-validation'
import { generateCompletionPDF } from '@/lib/pdf/completion-pdf'
import { getSigningBlock } from '@/lib/risk-assessment-view'
import { getServerSession } from '@/lib/session'
import { isValidSignatureDataUrl } from '@/lib/signature'
import { getUserById } from '@/lib/user-database'
import { generateVersionId } from '@/lib/version-manager'
import type { ComprehensionQuestion } from '@/types/comprehension-question'

function sanitizeFilename(title: string): string {
  return title.replace(/[/\\:*?"<>|]/g, '-').trim()
}

// Second-factor identity confirmation for kiosk sign-off (P8 hardening).
// Employee number takes priority when a worker has both set.
function verifyWorkerIdentity(
  worker: { employeeNumber: string | null; dateOfBirth: string | null },
  submittedValue: string
): boolean {
  const value = submittedValue.trim()
  if (worker.employeeNumber) {
    return value.toLowerCase() === worker.employeeNumber.trim().toLowerCase()
  }
  if (worker.dateOfBirth) {
    return value === worker.dateOfBirth
  }
  return true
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

  const blobPath = companyFolderPath
    ? `${companyFolderPath}/Completed Forms/${sanitizeFilename(templateTitle)}_v_${generateVersionId()}.pdf`
    : `completions/${recordId}.pdf`

  const blockBlobClient = containerClient.getBlockBlobClient(blobPath)
  await blockBlobClient.uploadData(buffer, {
    blobHTTPHeaders: { blobContentType: 'application/pdf' }
  })
  return blobPath
}

// The document as the worker will sign it, with the version to send back
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ companyId: string; assignmentId: string }> }
) {
  const session = await getServerSession()
  if (session) {
    return NextResponse.json(
      { error: 'Kiosk sign-off is not available to authenticated users.' },
      { status: 403 }
    )
  }

  try {
    const { companyId, assignmentId } = await params

    const company = await getCustomerCompanyById(companyId)
    if (!company || company.status === 'suspended') {
      return NextResponse.json({ error: 'Company not found' }, { status: 404 })
    }

    const workerId = request.nextUrl.searchParams.get('workerId')
    const worker = workerId ? await getUserById(workerId) : null
    if (
      !worker ||
      worker.customerCompanyId !== companyId ||
      worker.email !== null ||
      worker.deactivatedAt
    ) {
      return NextResponse.json(
        { error: 'Worker not found or not eligible for kiosk sign-off' },
        { status: 403 }
      )
    }

    const assignment = await getAssignmentWithTemplate(assignmentId)
    if (
      !assignment ||
      assignment.customerCompanyId !== companyId ||
      (assignment.userId && assignment.userId !== workerId)
    ) {
      return NextResponse.json(
        { error: 'Assignment not found' },
        { status: 404 }
      )
    }

    const { template } = assignment
    const content = template.riskAssessment

    // Only what the page shows: this endpoint is public
    return NextResponse.json({
      assignment: {
        id: assignment.id,
        template: {
          id: template.id,
          title: template.title,
          description: template.description,
          formSchema: template.formSchema,
          questions: template.questions,
          reviewDueAt: template.reviewDueAt,
          sourceType: template.sourceType,
          riskAssessment: content?.assessment
            ? {
                ...content,
                assessment: { ...content.assessment, assessedById: '' }
              }
            : null
        }
      },
      templateVersion: template.version
    })
  } catch (error) {
    console.error('Error fetching kiosk document:', error)
    return NextResponse.json(
      { error: 'Failed to fetch document' },
      { status: 500 }
    )
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ companyId: string; assignmentId: string }> }
) {
  const session = await getServerSession()
  if (session) {
    return NextResponse.json(
      { error: 'Kiosk sign-off is not available to authenticated users.' },
      { status: 403 }
    )
  }

  try {
    const { companyId, assignmentId } = await params

    const company = await getCustomerCompanyById(companyId)
    if (!company || company.status === 'suspended') {
      return NextResponse.json({ error: 'Company not found' }, { status: 404 })
    }

    const body = await request.json().catch(() => ({}))
    const {
      workerId,
      formData = {},
      answers = [],
      declarationName: rawDeclarationName = '',
      signatureDataUrl,
      verificationValue: rawVerificationValue = ''
    } = body as {
      templateVersion?: number
      workerId?: string
      formData?: Record<string, unknown>
      answers?: { id: string; answer: string }[]
      declarationName?: string
      signatureDataUrl?: unknown
      verificationValue?: string
    }
    const declarationName = rawDeclarationName.trim()
    const verificationValue = rawVerificationValue.trim()

    if (!workerId) {
      return NextResponse.json(
        { error: 'Missing required field: workerId' },
        { status: 400 }
      )
    }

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

    // Verify the worker is a no-email user belonging to this company
    const worker = await getUserById(workerId)
    if (
      !worker ||
      worker.customerCompanyId !== companyId ||
      worker.email !== null ||
      worker.deactivatedAt
    ) {
      return NextResponse.json(
        { error: 'Worker not found or not eligible for kiosk sign-off' },
        { status: 403 }
      )
    }

    if (worker.employeeNumber || worker.dateOfBirth) {
      if (!verificationValue) {
        return NextResponse.json(
          {
            error: worker.employeeNumber
              ? 'Please enter your employee number to confirm your identity.'
              : 'Please enter your date of birth to confirm your identity.',
            verificationError: true
          },
          { status: 400 }
        )
      }
      if (!verifyWorkerIdentity(worker, verificationValue)) {
        return NextResponse.json(
          {
            error: worker.employeeNumber
              ? 'Employee number does not match our records.'
              : 'Date of birth does not match our records.',
            verificationError: true
          },
          { status: 403 }
        )
      }
    }

    const assignment = await getAssignmentWithTemplate(assignmentId)
    if (!assignment || assignment.customerCompanyId !== companyId) {
      return NextResponse.json(
        { error: 'Assignment not found' },
        { status: 404 }
      )
    }

    // If it's an individual assignment, it must belong to this worker
    if (assignment.userId && assignment.userId !== workerId) {
      return NextResponse.json(
        { error: 'Assignment not found' },
        { status: 404 }
      )
    }

    const notSignable = getSigningBlock(
      assignment.template,
      body.templateVersion
    )
    if (notSignable) {
      return NextResponse.json(notSignable, { status: 409 })
    }

    // Validate comprehension answers
    const templateRecord = await getDocumentTemplateById(assignment.templateId)
    const questions =
      (templateRecord?.questions as ComprehensionQuestion[] | null) ?? []

    if (questions.length > 0) {
      const failedQuestionIds = questions
        .filter((q) => {
          const submitted = answers.find((a) => a.id === q.id)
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

    // Validate required form fields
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
      workerId
    )
    if (foreignFiles.length > 0) {
      return NextResponse.json(
        { error: `Invalid file for: ${foreignFiles.join(', ')}` },
        { status: 400 }
      )
    }

    const visibleFormData = getVisibleFormData(schema, formData)

    const record = await createCompletionRecord({
      assignmentId,
      signedById: workerId,
      formData:
        Object.keys(visibleFormData).length > 0 ? visibleFormData : undefined,
      signerIp: getRequestIp(request) ?? undefined,
      signerUserAgent: request.headers.get('user-agent') ?? undefined
    })

    if (!record) {
      return NextResponse.json(
        { error: 'Failed to record completion' },
        { status: 500 }
      )
    }

    // Generate and upload PDF — non-fatal if it fails
    try {
      const visibleSchema = schema.filter((f) =>
        isFieldVisible(f, visibleFormData)
      )
      const pdfBuffer = await generateCompletionPDF({
        templateTitle: assignment.template.title,
        signerName: worker.displayName,
        signerEmail: '',
        signedAt: new Date(record.signedAt),
        validUntil: record.validUntil ? new Date(record.validUntil) : null,
        templateReviewDueAt: templateRecord?.reviewDueAt
          ? new Date(templateRecord.reviewDueAt)
          : null,
        companyName: company.name,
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
        company.folderPath ?? null,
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
    console.error('Error recording kiosk completion:', error)
    return NextResponse.json(
      { error: 'Failed to record completion' },
      { status: 500 }
    )
  }
}
