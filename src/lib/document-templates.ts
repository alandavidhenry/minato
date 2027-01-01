import type { DocumentTemplate, Prisma } from '@/generated/prisma/client'
import type { ComprehensionQuestion } from '@/types/comprehension-question'
import type {
  DocumentTemplateCategory,
  DocumentTemplateSourceType,
  DocumentTemplateUploadMode
} from '@/types/document-template'
import type { FormSchema } from '@/types/form-schema'
import type { RiskAssessmentContent } from '@/types/risk-assessment'

import prisma from './prisma'
import { toJsonValue } from './prisma-json'
import { computeReviewDueAt } from './review-dates'
import {
  hasTemplateContentChanged,
  type TemplateContentKey
} from './template-version-diff'
import { getReviewPeriodMonthsForCompany } from './user-database'

export interface DocumentTemplateData {
  id: string
  title: string
  description: string | null
  blobPath: string | null
  formSchema: FormSchema | null
  questions: ComprehensionQuestion[] | null
  version: number
  tenantId: string | null
  ownerCompanyId: string | null
  category: DocumentTemplateCategory
  sourceType: DocumentTemplateSourceType
  uploadMode: DocumentTemplateUploadMode | null
  sourceDocBlobPath: string | null
  sourceDocOriginalBlobPath: string | null
  sourceDocFileName: string | null
  riskAssessment: RiskAssessmentContent | null
  reviewDueAt: string | null
  reviewPeriodMonths: number
  reviewOwnerId: string | null
  lastReviewedAt: string | null
  approvalStatus: string
  changeReason: string | null
  createdAt: string
  updatedAt: string
}

type PrismaDocumentTemplate = {
  id: string
  title: string
  description: string | null
  blobPath: string | null
  formSchema: unknown
  questions: unknown
  version: number
  tenantId: string | null
  ownerCompanyId: string | null
  category: string
  sourceType: string
  uploadMode: string | null
  sourceDocBlobPath: string | null
  sourceDocOriginalBlobPath: string | null
  sourceDocFileName: string | null
  riskAssessment?: unknown
  reviewDueAt: Date | null
  reviewPeriodMonths: number
  reviewOwnerId: string | null
  lastReviewedAt: Date | null
  approvalStatus: string
  changeReason: string | null
  createdAt: Date
  updatedAt: Date
}

function toDocumentTemplateData(
  template: PrismaDocumentTemplate
): DocumentTemplateData {
  return {
    id: template.id,
    title: template.title,
    description: template.description,
    blobPath: template.blobPath,
    formSchema: (template.formSchema as FormSchema | null) ?? null,
    questions: (template.questions as ComprehensionQuestion[] | null) ?? null,
    version: template.version,
    tenantId: template.tenantId,
    ownerCompanyId: template.ownerCompanyId ?? null,
    category: template.category as DocumentTemplateCategory,
    sourceType: template.sourceType as DocumentTemplateSourceType,
    uploadMode: template.uploadMode as DocumentTemplateUploadMode | null,
    sourceDocBlobPath: template.sourceDocBlobPath,
    sourceDocOriginalBlobPath: template.sourceDocOriginalBlobPath,
    sourceDocFileName: template.sourceDocFileName,
    riskAssessment:
      (template.riskAssessment as RiskAssessmentContent | null | undefined) ??
      null,
    reviewDueAt: template.reviewDueAt?.toISOString() ?? null,
    reviewPeriodMonths: template.reviewPeriodMonths,
    reviewOwnerId: template.reviewOwnerId ?? null,
    lastReviewedAt: template.lastReviewedAt?.toISOString() ?? null,
    approvalStatus: template.approvalStatus,
    changeReason: template.changeReason ?? null,
    createdAt: template.createdAt.toISOString(),
    updatedAt: template.updatedAt.toISOString()
  }
}

export async function createDocumentTemplate({
  title,
  description,
  blobPath,
  formSchema,
  questions,
  tenantId,
  ownerCompanyId,
  category,
  sourceType,
  uploadMode,
  sourceDocBlobPath,
  sourceDocOriginalBlobPath,
  sourceDocFileName,
  riskAssessment,
  copiedFromId,
  reviewOwnerId,
  reviewPeriodMonths,
  reviewerIds,
  requestedById
}: {
  title: string
  description?: string
  blobPath?: string
  formSchema?: FormSchema
  questions?: ComprehensionQuestion[]
  tenantId?: string
  ownerCompanyId?: string
  category?: DocumentTemplateCategory
  sourceType?: DocumentTemplateSourceType
  uploadMode?: DocumentTemplateUploadMode
  sourceDocBlobPath?: string
  sourceDocOriginalBlobPath?: string
  sourceDocFileName?: string
  riskAssessment?: RiskAssessmentContent
  // Library risk assessment this company copy is made from
  copiedFromId?: string
  reviewOwnerId?: string
  // Defaults to the tenant's default review period when omitted
  reviewPeriodMonths?: number
  // Tenant library templates pass reviewers: the template starts pending until one approves
  reviewerIds?: string[]
  requestedById?: string
}): Promise<DocumentTemplateData | null> {
  try {
    const period =
      reviewPeriodMonths ??
      (await getReviewPeriodMonthsForCompany(ownerCompanyId ?? null))
    const template = await prisma.documentTemplate.create({
      data: {
        title,
        description,
        blobPath,
        formSchema: toJsonValue(formSchema),
        questions: toJsonValue(questions),
        tenantId,
        ownerCompanyId,
        category,
        sourceType,
        uploadMode,
        sourceDocBlobPath,
        sourceDocOriginalBlobPath,
        sourceDocFileName,
        riskAssessment: toJsonValue(riskAssessment),
        copiedFromId,
        reviewOwnerId,
        reviewPeriodMonths: period,
        reviewDueAt: computeReviewDueAt(new Date(), period),
        ...(reviewerIds && {
          approvalStatus: 'pending-review',
          changeRequests: {
            create: {
              kind: 'create',
              requestedById: requestedById ?? null,
              reviewers: {
                create: [...new Set(reviewerIds)].map((reviewerId) => ({
                  reviewerId
                }))
              }
            }
          }
        })
      }
    })
    return toDocumentTemplateData(template)
  } catch (error) {
    console.error('Error creating document template:', error)
    return null
  }
}

// Tenant-managed template library only (Simon's consultancy-wide templates).
// Company-created templates (P17) are excluded — see getDocumentTemplatesByOwnerCompany.
export async function getAllDocumentTemplates(): Promise<
  DocumentTemplateData[]
> {
  try {
    const templates = await prisma.documentTemplate.findMany({
      where: { ownerCompanyId: null },
      orderBy: { title: 'asc' }
    })
    return templates.map(toDocumentTemplateData)
  } catch (error) {
    console.error('Error getting document templates:', error)
    return []
  }
}

// Templates created by a specific company's admin (P17 self-serve portal).
export async function getDocumentTemplatesByOwnerCompany(
  ownerCompanyId: string
): Promise<DocumentTemplateData[]> {
  try {
    const templates = await prisma.documentTemplate.findMany({
      where: { ownerCompanyId },
      orderBy: { title: 'asc' }
    })
    return templates.map(toDocumentTemplateData)
  } catch (error) {
    console.error('Error getting company-owned document templates:', error)
    return []
  }
}

export async function getDocumentTemplateById(
  id: string
): Promise<DocumentTemplateData | null> {
  try {
    const template = await prisma.documentTemplate.findUnique({ where: { id } })
    if (!template) return null
    return toDocumentTemplateData(template)
  } catch (error) {
    console.error('Error getting document template:', error)
    return null
  }
}

export async function updateDocumentTemplate(
  id: string,
  updates: {
    title?: string
    description?: string
    blobPath?: string
    formSchema?: FormSchema | null
    questions?: ComprehensionQuestion[] | null
    category?: DocumentTemplateCategory
    sourceType?: DocumentTemplateSourceType
    uploadMode?: DocumentTemplateUploadMode
    sourceDocBlobPath?: string
    sourceDocOriginalBlobPath?: string
    sourceDocFileName?: string
    riskAssessment?: RiskAssessmentContent | null
    reviewDueAt?: string | Date
    reviewOwnerId?: string | null
    reviewPeriodMonths?: number
  },
  // userId of the admin saving; recorded on the snapshot when content changes
  savedBy?: string | null
): Promise<boolean> {
  try {
    const existing = await prisma.documentTemplate.findUnique({
      where: { id }
    })
    if (!existing) return false

    const data = {
      ...(updates.title !== undefined && { title: updates.title }),
      ...(updates.description !== undefined && {
        description: updates.description
      }),
      ...(updates.blobPath !== undefined && { blobPath: updates.blobPath }),
      ...('formSchema' in updates && {
        formSchema: toJsonValue(updates.formSchema)
      }),
      ...('questions' in updates && {
        questions: toJsonValue(updates.questions)
      }),
      ...(updates.category !== undefined && {
        category: updates.category
      }),
      ...(updates.sourceType !== undefined && {
        sourceType: updates.sourceType
      }),
      ...(updates.uploadMode !== undefined && {
        uploadMode: updates.uploadMode
      }),
      ...(updates.sourceDocBlobPath !== undefined && {
        sourceDocBlobPath: updates.sourceDocBlobPath
      }),
      ...(updates.sourceDocOriginalBlobPath !== undefined && {
        sourceDocOriginalBlobPath: updates.sourceDocOriginalBlobPath
      }),
      ...(updates.sourceDocFileName !== undefined && {
        sourceDocFileName: updates.sourceDocFileName
      }),
      ...('riskAssessment' in updates && {
        riskAssessment: toJsonValue(updates.riskAssessment)
      }),
      // A new review date restarts the reminder cycle
      ...(updates.reviewDueAt !== undefined && {
        reviewDueAt: new Date(updates.reviewDueAt),
        lastReviewReminderAt: null
      }),
      ...(updates.reviewPeriodMonths !== undefined && {
        reviewPeriodMonths: updates.reviewPeriodMonths
      }),
      ...(updates.reviewOwnerId !== undefined && {
        reviewOwnerId: updates.reviewOwnerId
      })
    }

    const update = prisma.documentTemplate.update({ where: { id }, data })

    // A save that changes content keeps the pre-save content in history, at
    // the same version (no re-sign). Review-only updates write no snapshot.
    if (hasTemplateContentChanged(buildTemplateSnapshot(existing), updates)) {
      await prisma.$transaction([
        prisma.templateVersionHistory.create({
          data: {
            templateId: id,
            version: existing.version,
            changeReason: null,
            savedEdit: true,
            snapshot: buildTemplateSnapshot(existing) as Prisma.InputJsonValue,
            publishedBy: savedBy ?? null
          }
        }),
        update
      ])
    } else {
      await update
    }
    return true
  } catch (error) {
    console.error('Error updating document template:', error)
    return false
  }
}

// The content fields a version snapshot captures (review settings excluded).
export function buildTemplateSnapshot(
  template: Pick<DocumentTemplate, TemplateContentKey>
) {
  return {
    title: template.title,
    description: template.description,
    formSchema: template.formSchema,
    questions: template.questions,
    category: template.category,
    sourceType: template.sourceType,
    uploadMode: template.uploadMode,
    sourceDocBlobPath: template.sourceDocBlobPath,
    sourceDocOriginalBlobPath: template.sourceDocOriginalBlobPath,
    sourceDocFileName: template.sourceDocFileName,
    riskAssessment: template.riskAssessment
  }
}

export async function deleteDocumentTemplate(id: string): Promise<boolean> {
  try {
    await prisma.documentTemplate.delete({ where: { id } })
    return true
  } catch (error) {
    console.error('Error deleting document template:', error)
    return false
  }
}

// Snapshots the current (about-to-be-replaced) content into
// TemplateVersionHistory, then increments the template version and
// optionally applies content updates — both in one transaction so a version
// is never incremented without its predecessor being recorded.
// Returns the updated template (with the new version number) or null if not found.
export async function publishNewTemplateVersion(
  id: string,
  params: {
    changeReason?: string
    publishedBy?: string
    title?: string
    description?: string
    blobPath?: string
    formSchema?: FormSchema | null
    questions?: ComprehensionQuestion[] | null
    category?: DocumentTemplateCategory
    sourceDocBlobPath?: string
    sourceDocOriginalBlobPath?: string
    sourceDocFileName?: string
    riskAssessment?: RiskAssessmentContent | null
  }
): Promise<DocumentTemplateData | null> {
  try {
    const existing = await prisma.documentTemplate.findUnique({
      where: { id }
    })
    if (!existing) return null

    const [, template] = await prisma.$transaction([
      // The archived entry keeps the reason that produced the version being
      // replaced; the new reason is stored on the template for the new version.
      prisma.templateVersionHistory.create({
        data: {
          templateId: id,
          version: existing.version,
          changeReason: existing.changeReason,
          snapshot: buildTemplateSnapshot(existing) as Prisma.InputJsonValue,
          publishedBy: params.publishedBy
        }
      }),
      prisma.documentTemplate.update({
        where: { id },
        data: {
          version: { increment: 1 },
          changeReason: params.changeReason ?? null,
          // Publishing counts as a review: restart the 12-month clock
          reviewDueAt: computeReviewDueAt(
            new Date(),
            existing.reviewPeriodMonths
          ),
          lastReviewedAt: new Date(),
          lastReviewReminderAt: null,
          ...(params.title !== undefined && { title: params.title }),
          ...(params.description !== undefined && {
            description: params.description
          }),
          ...(params.blobPath !== undefined && { blobPath: params.blobPath }),
          ...('formSchema' in params && {
            formSchema: toJsonValue(params.formSchema)
          }),
          ...('questions' in params && {
            questions: toJsonValue(params.questions)
          }),
          ...(params.category !== undefined && {
            category: params.category
          }),
          ...(params.sourceDocBlobPath !== undefined && {
            sourceDocBlobPath: params.sourceDocBlobPath
          }),
          ...(params.sourceDocOriginalBlobPath !== undefined && {
            sourceDocOriginalBlobPath: params.sourceDocOriginalBlobPath
          }),
          ...(params.sourceDocFileName !== undefined && {
            sourceDocFileName: params.sourceDocFileName
          }),
          ...('riskAssessment' in params && {
            riskAssessment: toJsonValue(params.riskAssessment)
          })
        }
      })
    ])
    return toDocumentTemplateData(template)
  } catch (error) {
    console.error('Error publishing new template version:', error)
    return null
  }
}
