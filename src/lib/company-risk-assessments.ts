// A company's own risk assessments, from draft to completed (plan 1.5).
//
// Until it is first completed, the stored content is the draft. Once completed,
// that content is what workers read and sign, so later edits are kept apart in
// riskAssessmentDraft until someone completes them as a new version.
import type { DocumentTemplate, Prisma } from '@/generated/prisma/client'
import type { ComprehensionQuestion } from '@/types/comprehension-question'
import type {
  RiskAssessmentContent,
  RiskCompletionIssue
} from '@/types/risk-assessment'

import { buildTemplateSnapshot } from './document-templates'
import prisma from './prisma'
import { toJsonValue } from './prisma-json'
import { reviewDueDate } from './risk-assessment-view'
import { getCompletionIssues } from './risk-matrix'

/** 'changed': completed, with edits waiting to be completed */
export type RiskAssessmentStatus = 'draft' | 'completed' | 'changed'

export interface RiskAssessmentText {
  title: string
  content: RiskAssessmentContent
  questions: ComprehensionQuestion[] | null
}

export interface CompanyRiskAssessment {
  id: string
  version: number
  status: RiskAssessmentStatus
  /** What workers read and sign. Null until first completed. */
  completed: RiskAssessmentText | null
  /** What the editor opens: the latest text, completed or not */
  latest: RiskAssessmentText
  reviewDueAt: string | null
  /** Send back when saving or completing, so nobody overwrites a colleague */
  updatedAt: string
}

export interface CompanyRiskAssessmentSummary {
  id: string
  title: string
  reference: string | null
  hazardCount: number
  version: number
  status: RiskAssessmentStatus
  assessedByName: string | null
  reviewDueAt: string | null
  updatedAt: string
}

export type SaveResult =
  | { ok: true; updatedAt: string }
  | { ok: false; reason: 'not-found' | 'conflict' }

export type CompleteResult =
  | { ok: true; title: string; version: number; isNewVersion: boolean }
  | { ok: false; reason: 'not-found' | 'conflict' | 'no-changes' }
  | { ok: false; reason: 'missing-change-reason' }
  | { ok: false; reason: 'incomplete'; issues: RiskCompletionIssue[] }

const OWN = (companyId: string) => ({
  ownerCompanyId: companyId,
  sourceType: 'risk-assessment'
})

function isRecordNotFound(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === 'P2025'
}

function liveText(template: DocumentTemplate): RiskAssessmentText {
  return {
    title: template.title,
    content: template.riskAssessment as unknown as RiskAssessmentContent,
    questions: template.questions as unknown as ComprehensionQuestion[] | null
  }
}

function toCompanyRiskAssessment(
  template: DocumentTemplate
): CompanyRiskAssessment {
  const live = liveText(template)
  const pending =
    template.riskAssessmentDraft as unknown as RiskAssessmentText | null
  const isCompleted = Boolean(live.content.assessment)

  return {
    id: template.id,
    version: template.version,
    status: !isCompleted ? 'draft' : pending ? 'changed' : 'completed',
    completed: isCompleted ? live : null,
    latest: pending ?? live,
    reviewDueAt: isCompleted
      ? (template.reviewDueAt?.toISOString() ?? null)
      : null,
    updatedAt: template.updatedAt.toISOString()
  }
}

async function findOwn(
  id: string,
  companyId: string
): Promise<DocumentTemplate | null> {
  const template = await prisma.documentTemplate.findFirst({
    where: { id, ...OWN(companyId) }
  })
  return template?.riskAssessment ? template : null
}

export async function getCompanyRiskAssessment(
  id: string,
  companyId: string
): Promise<CompanyRiskAssessment | null> {
  const template = await findOwn(id, companyId)
  return template && toCompanyRiskAssessment(template)
}

export async function listCompanyRiskAssessments(
  companyId: string
): Promise<CompanyRiskAssessmentSummary[]> {
  const templates = await prisma.documentTemplate.findMany({
    where: OWN(companyId),
    orderBy: { title: 'asc' }
  })
  return templates
    .filter((template) => template.riskAssessment)
    .map((template) => {
      const { latest, completed, ...ra } = toCompanyRiskAssessment(template)
      return {
        id: ra.id,
        title: latest.title,
        reference: latest.content.reference ?? null,
        hazardCount: latest.content.hazards.length,
        version: ra.version,
        status: ra.status,
        assessedByName: completed?.content.assessment?.assessedByName ?? null,
        reviewDueAt: ra.reviewDueAt,
        updatedAt: ra.updatedAt
      }
    })
}

/** How many risk assessments the company holds that came from the library */
export function countLibraryCopies(companyId: string): Promise<number> {
  return prisma.documentTemplate.count({
    where: { ...OWN(companyId), copiedFromId: { not: null } }
  })
}

/** Saves edits without changing what workers sign */
export async function saveCompanyRiskAssessment(
  id: string,
  companyId: string,
  text: RiskAssessmentText,
  expectedUpdatedAt: string
): Promise<SaveResult> {
  const template = await findOwn(id, companyId)
  if (!template) return { ok: false, reason: 'not-found' }
  const { status } = toCompanyRiskAssessment(template)

  // Only completing sets the assessor and date, whatever the client sends
  const content = { ...text.content, assessment: null }
  const data =
    status === 'draft'
      ? {
          title: text.title,
          riskAssessment: toJsonValue(content),
          questions: toJsonValue(text.questions)
        }
      : { riskAssessmentDraft: toJsonValue({ ...text, content }) }

  return update(id, companyId, expectedUpdatedAt, data)
}

/** Drops the edits made since it was last completed */
export async function discardCompanyRiskAssessmentChanges(
  id: string,
  companyId: string,
  expectedUpdatedAt: string
): Promise<SaveResult> {
  return update(id, companyId, expectedUpdatedAt, {
    riskAssessmentDraft: toJsonValue(null)
  })
}

async function update(
  id: string,
  companyId: string,
  expectedUpdatedAt: string,
  data: Prisma.DocumentTemplateUpdateInput
): Promise<SaveResult> {
  try {
    const saved = await prisma.documentTemplate.update({
      where: { id, ...OWN(companyId), updatedAt: new Date(expectedUpdatedAt) },
      data,
      select: { updatedAt: true }
    })
    return { ok: true, updatedAt: saved.updatedAt.toISOString() }
  } catch (error) {
    if (isRecordNotFound(error)) return { ok: false, reason: 'conflict' }
    throw error
  }
}

/**
 * Makes the latest text the one workers sign, with this person as the assessor
 * and today as the date. The first completion keeps version 1. Later ones
 * archive the old version and need a reason.
 */
export async function completeCompanyRiskAssessment(
  id: string,
  companyId: string,
  {
    assessor,
    ownsReview,
    expectedUpdatedAt,
    changeReason,
    now = new Date()
  }: {
    assessor: { id: string; name: string }
    /** False for owner admins, who are not members of the company */
    ownsReview: boolean
    expectedUpdatedAt: string
    changeReason?: string
    now?: Date
  }
): Promise<CompleteResult> {
  const template = await findOwn(id, companyId)
  if (!template) return { ok: false, reason: 'not-found' }
  const { status, latest } = toCompanyRiskAssessment(template)
  if (status === 'completed') return { ok: false, reason: 'no-changes' }

  const isNewVersion = status === 'changed'
  if (isNewVersion && !changeReason?.trim()) {
    return { ok: false, reason: 'missing-change-reason' }
  }
  const issues = getCompletionIssues(latest.content, now)
  if (issues.length > 0) return { ok: false, reason: 'incomplete', issues }

  const content: RiskAssessmentContent = {
    ...latest.content,
    assessment: {
      assessedById: assessor.id,
      assessedByName: assessor.name,
      assessedAt: now.toISOString()
    }
  }

  const complete = prisma.documentTemplate.update({
    // A colleague's save in the meantime must not be completed unseen
    where: { id, ...OWN(companyId), updatedAt: new Date(expectedUpdatedAt) },
    data: {
      title: latest.title,
      questions: toJsonValue(latest.questions),
      riskAssessment: toJsonValue(content),
      riskAssessmentDraft: toJsonValue(null),
      reviewDueAt: reviewDueDate(content),
      lastReviewedAt: now,
      lastReviewReminderAt: null,
      ...(content.reviewPeriodMonths && {
        reviewPeriodMonths: content.reviewPeriodMonths
      }),
      ...(ownsReview && { reviewOwnerId: assessor.id }),
      ...(isNewVersion && {
        version: { increment: 1 },
        changeReason: changeReason!.trim()
      })
    }
  })

  try {
    let saved: DocumentTemplate
    if (isNewVersion) {
      ;[saved] = await prisma.$transaction([
        complete,
        prisma.templateVersionHistory.create({
          data: {
            templateId: id,
            version: template.version,
            changeReason: template.changeReason,
            snapshot: buildTemplateSnapshot(template) as Prisma.InputJsonValue,
            publishedBy: assessor.id
          }
        })
      ])
    } else {
      saved = await complete
    }
    return {
      ok: true,
      title: saved.title,
      version: saved.version,
      isNewVersion
    }
  } catch (error) {
    if (isRecordNotFound(error)) return { ok: false, reason: 'conflict' }
    throw error
  }
}

/** Why this template cannot be assigned to anyone, or null when it can */
export function getAssignmentBlock(template: {
  sourceType: string
  ownerCompanyId: string | null
  riskAssessment: RiskAssessmentContent | null
}): string | null {
  if (template.sourceType !== 'risk-assessment') return null
  if (!template.ownerCompanyId) {
    return 'Library risk assessments cannot be assigned. The company needs its own copy first.'
  }
  if (!template.riskAssessment?.assessment) {
    return 'Complete this risk assessment before assigning it.'
  }
  return null
}
