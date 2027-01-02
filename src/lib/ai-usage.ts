// Counts each company's use of AI against its monthly allowance
import type { Prisma } from '@/generated/prisma/client'
import type { DraftReview } from '@/types/ai-draft-review'

import { getEntitlements } from './entitlements'
import prisma from './prisma'

export type AiKind = 'ra-draft' | 'questions'

export interface AiAllowance {
  used: number
  limit: number
}

export type AiReservation =
  ({ ok: true; id: string } & AiAllowance) | ({ ok: false } & AiAllowance)

// A request that never finished (server restart) stops counting after this
const PENDING_MS = 10 * 60 * 1000

function limitFor(plan: string | undefined, kind: AiKind): number {
  const plans = getEntitlements(plan)
  return kind === 'ra-draft'
    ? plans.aiDraftsPerMonth
    : plans.aiQuestionsPerMonth
}

function countsThisMonth(
  companyId: string,
  kind: AiKind,
  now: Date
): Prisma.AiGenerationWhereInput {
  const monthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
  )
  return {
    customerCompanyId: companyId,
    kind,
    createdAt: { gte: monthStart },
    OR: [
      { status: 'succeeded' },
      {
        status: 'pending',
        createdAt: { gte: new Date(now.getTime() - PENDING_MS) }
      }
    ]
  }
}

async function readAllowance(
  db: Prisma.TransactionClient,
  companyId: string,
  kind: AiKind,
  now: Date
): Promise<AiAllowance> {
  const [company, used] = await Promise.all([
    db.customerCompany.findUnique({
      where: { id: companyId },
      select: { plan: true }
    }),
    db.aiGeneration.count({ where: countsThisMonth(companyId, kind, now) })
  ])
  return { used, limit: limitFor(company?.plan, kind) }
}

export function getAiAllowance(
  companyId: string,
  kind: AiKind,
  now = new Date()
): Promise<AiAllowance> {
  return readAllowance(prisma, companyId, kind, now)
}

/**
 * Takes one use from this month's allowance before calling the model. The lock
 * makes a company's requests queue here, so several at once cannot all pass
 * the check.
 */
export function reserveAiGeneration(
  {
    companyId,
    userId,
    kind,
    request
  }: { companyId: string; userId: string; kind: AiKind; request?: unknown },
  now = new Date()
): Promise<AiReservation> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`ai:${companyId}`}))`
    const { used, limit } = await readAllowance(tx, companyId, kind, now)
    if (used >= limit) return { ok: false, used, limit }

    const { id } = await tx.aiGeneration.create({
      data: {
        customerCompanyId: companyId,
        userId,
        kind,
        request: request as Prisma.InputJsonValue | undefined,
        createdAt: now
      },
      select: { id: true }
    })
    return { ok: true, id, used: used + 1, limit }
  })
}

export async function finishAiGeneration(
  id: string,
  data: {
    model: string
    inputTokens: number | null
    outputTokens: number | null
    result?: unknown
    sourceIds?: string[]
    templateId?: string
  }
): Promise<void> {
  await prisma.aiGeneration.update({
    where: { id },
    data: {
      ...data,
      result: data.result as Prisma.InputJsonValue | undefined,
      status: 'succeeded'
    }
  })
}

export interface AiDraftInfo {
  createdAt: string
  /** The assessments the model was shown */
  sources: { title: string; reference: string | null }[]
  /** Null when the check failed. Missing on drafts made before it existed. */
  review?: DraftReview | null
}

function readReview(result: unknown): DraftReview | null | undefined {
  const review = (result as { review?: DraftReview | null } | null)?.review
  if (!review) return review
  // The models and tokens used are not for customers
  return { addedHazards: review.addedHazards, concerns: review.concerns }
}

/** How AI drafted this risk assessment, or null when a person wrote it */
export async function getAiDraftInfo(
  templateId: string,
  companyId: string
): Promise<AiDraftInfo | null> {
  const draft = await prisma.aiGeneration.findFirst({
    where: { templateId, customerCompanyId: companyId, status: 'succeeded' },
    select: { createdAt: true, sourceIds: true, result: true }
  })
  if (!draft) return null

  const sources = await prisma.documentTemplate.findMany({
    where: {
      id: { in: draft.sourceIds },
      OR: [{ ownerCompanyId: null }, { ownerCompanyId: companyId }]
    },
    select: { title: true, riskAssessment: true },
    orderBy: { title: 'asc' }
  })
  return {
    createdAt: draft.createdAt.toISOString(),
    review: readReview(draft.result),
    sources: sources.map(({ title, riskAssessment }) => ({
      title,
      reference:
        (riskAssessment as { reference?: string | null } | null)?.reference ??
        null
    }))
  }
}

/** Gives the use back: people only pay for results */
export async function failAiGeneration(id: string): Promise<void> {
  try {
    await prisma.aiGeneration.update({
      where: { id },
      data: { status: 'failed' }
    })
  } catch (error) {
    // It stops counting by itself after PENDING_MS
    console.error('Error releasing AI use:', error)
  }
}
