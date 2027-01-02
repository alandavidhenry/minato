// Search over the shared risk assessment library. Lists never carry the full
// content: the library holds hundreds of assessments.
import { Prisma } from '@/generated/prisma/client'
import type { RiskAssessmentContent } from '@/types/risk-assessment'

import prisma from './prisma'

export const LIBRARY_PAGE_SIZE = 20
const MAX_QUERY_WORDS = 12
const MAX_MATCH_WORDS = 60

export interface LibraryListItem {
  id: string
  title: string
  reference: string | null
  hazardCount: number
}

export interface LibraryPage {
  items: LibraryListItem[]
  total: number
  page: number
  pageSize: number
}

export interface LibraryMatch {
  id: string
  title: string
  content: RiskAssessmentContent
}

// Must stay the same expression as the index "DocumentTemplate_ra_search_idx",
// or PostgreSQL cannot use it
const SEARCH_VECTOR = Prisma.sql`(
  setweight(to_tsvector('english'::regconfig, "title"), 'A') ||
  setweight(jsonb_to_tsvector('english'::regconfig, COALESCE("riskAssessment", '{}'::jsonb), '["string"]'::jsonb), 'B')
)`

const APPROVED_LIBRARY = Prisma.sql`
  "sourceType" = 'risk-assessment' AND "ownerCompanyId" IS NULL
  AND "approvalStatus" = 'approved' AND "riskAssessment" IS NOT NULL`

function wordsOf(text: string, limit: number): string[] {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
  return [...new Set(words)].slice(0, limit)
}

/** Every word must match, as the start of a word: 'fork tru' finds forklift trucks */
export function toSearchQuery(text: string): string {
  return wordsOf(text, MAX_QUERY_WORDS)
    .map((word) => `${word}:*`)
    .join(' & ')
}

/** Any word may match: used to rank assessments by how alike they are */
export function toSimilarityQuery(text: string): string {
  return wordsOf(text, MAX_MATCH_WORDS)
    .filter((word) => word.length > 2)
    .join(' | ')
}

export async function searchRiskAssessmentLibrary({
  query = '',
  page = 1
}: {
  query?: string
  page?: number
}): Promise<LibraryPage> {
  const search = toSearchQuery(query)
  const tsQuery = Prisma.sql`to_tsquery('english'::regconfig, ${search})`
  const where = search
    ? Prisma.sql`${APPROVED_LIBRARY} AND ${SEARCH_VECTOR} @@ ${tsQuery}`
    : APPROVED_LIBRARY
  const order = search
    ? Prisma.sql`ts_rank(${SEARCH_VECTOR}, ${tsQuery}) DESC, "title", "id"`
    : Prisma.sql`"title", "id"`

  const [items, [{ total }]] = await Promise.all([
    prisma.$queryRaw<LibraryListItem[]>`
      SELECT "id", "title", "riskAssessment"->>'reference' AS "reference",
        jsonb_array_length("riskAssessment"->'hazards')::int AS "hazardCount"
      FROM "DocumentTemplate"
      WHERE ${where}
      ORDER BY ${order}
      LIMIT ${LIBRARY_PAGE_SIZE} OFFSET ${(page - 1) * LIBRARY_PAGE_SIZE}`,
    prisma.$queryRaw<[{ total: number }]>`
      SELECT count(*)::int AS "total" FROM "DocumentTemplate" WHERE ${where}`
  ])

  return { items, total, page, pageSize: LIBRARY_PAGE_SIZE }
}

/**
 * The assessments most like a described activity, best first: from the library
 * and this company's own completed ones. Never another company's. Without a
 * company, only the library.
 */
export async function findSimilarRiskAssessments(
  description: string,
  companyId: string | null,
  limit = 5
): Promise<LibraryMatch[]> {
  const search = toSimilarityQuery(description)
  if (!search) return []
  const tsQuery = Prisma.sql`to_tsquery('english'::regconfig, ${search})`

  return prisma.$queryRaw<LibraryMatch[]>`
    SELECT "id", "title", "riskAssessment" AS "content"
    FROM "DocumentTemplate"
    WHERE "sourceType" = 'risk-assessment' AND "riskAssessment" IS NOT NULL
      AND (
        ("ownerCompanyId" IS NULL AND "approvalStatus" = 'approved')
        OR ("ownerCompanyId" = ${companyId}
          AND jsonb_typeof("riskAssessment"->'assessment') = 'object')
      )
      AND ${SEARCH_VECTOR} @@ ${tsQuery}
    ORDER BY ts_rank(${SEARCH_VECTOR}, ${tsQuery}, 1) DESC, "id"
    LIMIT ${limit}`
}
