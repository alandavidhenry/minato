// A company's own risk assessments, from draft to completed (plan 1.5).
//
// Until it is first completed, the stored content is the draft. Once completed,
// that content is what workers read and sign, so later edits are kept apart in
// riskAssessmentDraft until someone completes them as a new version.
//
// A company may require a second approval. Its assessor then submits the text
// in place of completing it, which locks it. A different person approves it,
// which completes it, or sends it back.
import type { DocumentTemplate, Prisma } from '@/generated/prisma/client'
import type { ComprehensionQuestion } from '@/types/comprehension-question'
import type {
  RiskAssessmentContent,
  RiskAssessmentRecord,
  RiskAssessmentReturn,
  RiskAssessmentSubmission,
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
  /** The company requires a second person to approve it */
  needsApproval: boolean
  /** Set while it waits for approval. It cannot be edited until then. */
  submission: RiskAssessmentSubmission | null
  /** Why it was last sent back, until it is submitted again */
  sentBack: RiskAssessmentReturn | null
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
  awaitingApproval: boolean
  assessedByName: string | null
  reviewDueAt: string | null
  updatedAt: string
}

export type SaveResult =
  | { ok: true; updatedAt: string }
  | { ok: false; reason: 'not-found' | 'conflict' | 'awaiting-approval' }

/** Why the text cannot be completed or submitted as it stands */
type NotReady =
  | {
      ok: false
      reason:
        | 'not-found'
        | 'conflict'
        | 'no-changes'
        | 'missing-change-reason'
        | 'awaiting-approval'
    }
  | { ok: false; reason: 'incomplete'; issues: RiskCompletionIssue[] }

interface Completed {
  ok: true
  title: string
  version: number
  isNewVersion: boolean
}

export type CompleteResult =
  Completed | NotReady | { ok: false; reason: 'needs-approval' }

export type SubmitResult =
  | { ok: true; title: string }
  | NotReady
  | { ok: false; reason: 'approval-not-required' }

export type ApproveResult =
  | Completed
  | NotReady
  | { ok: false; reason: 'not-submitted' | 'own-submission' }

interface Person {
  id: string
  name: string
}

type OwnTemplate = DocumentTemplate & {
  ownerCompany?: { requireSecondApproval: boolean } | null
}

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

function toCompanyRiskAssessment(template: OwnTemplate): CompanyRiskAssessment {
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
    needsApproval: template.ownerCompany?.requireSecondApproval ?? false,
    submission:
      template.riskAssessmentSubmission as unknown as RiskAssessmentSubmission | null,
    sentBack:
      template.riskAssessmentReturn as unknown as RiskAssessmentReturn | null,
    updatedAt: template.updatedAt.toISOString()
  }
}

async function findOwn(
  id: string,
  companyId: string
): Promise<OwnTemplate | null> {
  const template = await prisma.documentTemplate.findFirst({
    where: { id, ...OWN(companyId) },
    include: { ownerCompany: { select: { requireSecondApproval: true } } }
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
        awaitingApproval: ra.submission !== null,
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
  const { status, submission } = toCompanyRiskAssessment(template)
  if (submission) return { ok: false, reason: 'awaiting-approval' }

  // Only completing sets these names and dates, whatever the client sends
  const content = { ...text.content, assessment: null, reviewedByName: null }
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
  const template = await findOwn(id, companyId)
  if (!template) return { ok: false, reason: 'not-found' }
  if (template.riskAssessmentSubmission) {
    return { ok: false, reason: 'awaiting-approval' }
  }
  return update(id, companyId, expectedUpdatedAt, {
    riskAssessmentDraft: toJsonValue(null),
    riskAssessmentReturn: toJsonValue(null)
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

/** Checks that the latest text is ready to be completed, by whatever route */
function checkReady(
  ra: CompanyRiskAssessment,
  changeReason: string | null | undefined,
  now: Date
): NotReady | null {
  if (ra.status === 'completed') return { ok: false, reason: 'no-changes' }
  if (ra.status === 'changed' && !changeReason?.trim()) {
    return { ok: false, reason: 'missing-change-reason' }
  }
  const issues = getCompletionIssues(ra.latest.content, now)
  return issues.length > 0 ? { ok: false, reason: 'incomplete', issues } : null
}

/**
 * Makes the latest text the one workers sign. The first completion keeps
 * version 1. Later ones archive the old version and need a reason.
 */
async function publish(
  template: OwnTemplate,
  companyId: string,
  {
    assessment,
    reviewOwnerId,
    expectedUpdatedAt,
    changeReason,
    publishedBy,
    now
  }: {
    assessment: RiskAssessmentRecord
    reviewOwnerId: string | null
    expectedUpdatedAt: string
    changeReason?: string | null
    publishedBy: string
    now: Date
  }
): Promise<Completed | NotReady> {
  const { id } = template
  const { status, latest } = toCompanyRiskAssessment(template)
  const isNewVersion = status === 'changed'
  const content: RiskAssessmentContent = {
    ...latest.content,
    assessment,
    reviewedByName: assessment.approvedByName ?? null
  }

  const complete = prisma.documentTemplate.update({
    // A colleague's save in the meantime must not be completed unseen
    where: { id, ...OWN(companyId), updatedAt: new Date(expectedUpdatedAt) },
    data: {
      title: latest.title,
      questions: toJsonValue(latest.questions),
      riskAssessment: toJsonValue(content),
      riskAssessmentDraft: toJsonValue(null),
      riskAssessmentSubmission: toJsonValue(null),
      riskAssessmentReturn: toJsonValue(null),
      reviewDueAt: reviewDueDate(content),
      lastReviewedAt: now,
      lastReviewReminderAt: null,
      ...(content.reviewPeriodMonths && {
        reviewPeriodMonths: content.reviewPeriodMonths
      }),
      ...(reviewOwnerId && { reviewOwnerId }),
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
            publishedBy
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

/**
 * One person completes it, as the assessor, with today as the date. Refused
 * when the company requires a second approval.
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
    assessor: Person
    /** False for owner admins, who are not members of the company */
    ownsReview: boolean
    expectedUpdatedAt: string
    changeReason?: string
    now?: Date
  }
): Promise<CompleteResult> {
  const template = await findOwn(id, companyId)
  if (!template) return { ok: false, reason: 'not-found' }
  const ra = toCompanyRiskAssessment(template)
  if (ra.submission) return { ok: false, reason: 'awaiting-approval' }
  if (ra.needsApproval) return { ok: false, reason: 'needs-approval' }
  const notReady = checkReady(ra, changeReason, now)
  if (notReady) return notReady

  return publish(template, companyId, {
    assessment: {
      assessedById: assessor.id,
      assessedByName: assessor.name,
      assessedAt: now.toISOString()
    },
    reviewOwnerId: ownsReview ? assessor.id : null,
    expectedUpdatedAt,
    changeReason,
    publishedBy: assessor.id,
    now
  })
}

/** The assessor sends the latest text to a second person, and locks it */
export async function submitCompanyRiskAssessment(
  id: string,
  companyId: string,
  {
    assessor,
    expectedUpdatedAt,
    changeReason,
    now = new Date()
  }: {
    assessor: Person
    expectedUpdatedAt: string
    changeReason?: string
    now?: Date
  }
): Promise<SubmitResult> {
  const template = await findOwn(id, companyId)
  if (!template) return { ok: false, reason: 'not-found' }
  const ra = toCompanyRiskAssessment(template)
  if (ra.submission) return { ok: false, reason: 'awaiting-approval' }
  if (!ra.needsApproval) return { ok: false, reason: 'approval-not-required' }
  const notReady = checkReady(ra, changeReason, now)
  if (notReady) return notReady

  const submission: RiskAssessmentSubmission = {
    submittedById: assessor.id,
    submittedByName: assessor.name,
    submittedAt: now.toISOString(),
    changeReason: changeReason?.trim() || null
  }
  const saved = await update(id, companyId, expectedUpdatedAt, {
    riskAssessmentSubmission: toJsonValue(submission),
    riskAssessmentReturn: toJsonValue(null)
  })
  return saved.ok ? { ok: true, title: ra.latest.title } : saved
}

/**
 * A second person approves exactly the text that was submitted. It is then
 * complete, with the submitter as the assessor.
 */
export async function approveCompanyRiskAssessment(
  id: string,
  companyId: string,
  {
    approver,
    expectedUpdatedAt,
    now = new Date()
  }: { approver: Person; expectedUpdatedAt: string; now?: Date }
): Promise<ApproveResult> {
  const template = await findOwn(id, companyId)
  if (!template) return { ok: false, reason: 'not-found' }
  const ra = toCompanyRiskAssessment(template)
  const { submission } = ra
  if (!submission) return { ok: false, reason: 'not-submitted' }
  if (submission.submittedById === approver.id) {
    return { ok: false, reason: 'own-submission' }
  }
  const notReady = checkReady(ra, submission.changeReason, now)
  if (notReady) return notReady

  return publish(template, companyId, {
    assessment: {
      assessedById: submission.submittedById,
      assessedByName: submission.submittedByName,
      assessedAt: submission.submittedAt,
      approvedById: approver.id,
      approvedByName: approver.name,
      approvedAt: now.toISOString()
    },
    reviewOwnerId: submission.submittedById,
    expectedUpdatedAt,
    changeReason: submission.changeReason,
    publishedBy: approver.id,
    now
  })
}

/**
 * Unlocks submitted text for editing. An approver gives a comment. The
 * submitter takes their own back without one.
 */
export async function returnCompanyRiskAssessment(
  id: string,
  companyId: string,
  {
    comment,
    by,
    expectedUpdatedAt,
    now = new Date()
  }: {
    comment: string | null
    by: Person
    expectedUpdatedAt: string
    now?: Date
  }
): Promise<
  | { ok: true; title: string; submittedById: string }
  | {
      ok: false
      reason: 'not-found' | 'conflict' | 'not-submitted' | 'missing-comment'
    }
> {
  const template = await findOwn(id, companyId)
  if (!template) return { ok: false, reason: 'not-found' }
  const { submission, latest } = toCompanyRiskAssessment(template)
  if (!submission) return { ok: false, reason: 'not-submitted' }
  if (!comment && submission.submittedById !== by.id) {
    return { ok: false, reason: 'missing-comment' }
  }

  const sentBack: RiskAssessmentReturn | null = comment
    ? { returnedByName: by.name, returnedAt: now.toISOString(), comment }
    : null
  const saved = await update(id, companyId, expectedUpdatedAt, {
    riskAssessmentSubmission: toJsonValue(null),
    riskAssessmentReturn: toJsonValue(sentBack)
  })
  if (!saved.ok) return { ok: false, reason: 'conflict' }
  return {
    ok: true,
    title: latest.title,
    submittedById: submission.submittedById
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
