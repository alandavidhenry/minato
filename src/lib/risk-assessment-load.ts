// src/lib/risk-assessment-load.ts
// Turns imported library RAs (plan 1.2) into DocumentTemplate rows. Pure, so
// the loader script stays a thin wrapper around the database.
import type { ImportCandidate } from '@/types/risk-assessment-import'

/** Library RAs are reviewed once a year (D12) */
export const LIBRARY_REVIEW_MONTHS = 12

/**
 * Review dates are spread over the year after the first review point (D12),
 * so 845 reminders do not land on one day. Candidates are staggered in the
 * order given, which is reference order.
 */
export function libraryReviewDue(
  importedAt: Date,
  index: number,
  total: number
): Date {
  const monthsIntoYear = total > 0 ? Math.floor((index * 12) / total) : 0
  const due = new Date(importedAt)
  due.setUTCMonth(due.getUTCMonth() + LIBRARY_REVIEW_MONTHS + monthsIntoYear)
  return due
}

export interface LibraryTemplateRow {
  id: string
  title: string
  description: null
  formSchema: null
  questions: null
  version: number
  tenantId: string
  category: string
  sourceType: 'risk-assessment'
  riskAssessment: ImportCandidate['content']
  reviewDueAt: Date
  reviewPeriodMonths: number
  approvalStatus: 'approved'
  approvedAt: Date
}

/**
 * The DocumentTemplate row for one imported RA. The import key is the id, so
 * loading the same report twice does not create duplicates.
 */
export function libraryTemplateRow(
  candidate: ImportCandidate,
  options: { tenantId: string; importedAt: Date; index: number; total: number }
): LibraryTemplateRow {
  return {
    id: candidate.importKey,
    title: candidate.title,
    description: null,
    formSchema: null,
    questions: null,
    version: 1,
    tenantId: options.tenantId,
    category: 'Risk Assessment',
    sourceType: 'risk-assessment',
    riskAssessment: candidate.content,
    reviewDueAt: libraryReviewDue(
      options.importedAt,
      options.index,
      options.total
    ),
    reviewPeriodMonths: LIBRARY_REVIEW_MONTHS,
    approvalStatus: 'approved',
    approvedAt: options.importedAt
  }
}
