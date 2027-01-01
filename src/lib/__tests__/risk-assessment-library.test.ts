import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  findSimilarRiskAssessments,
  searchRiskAssessmentLibrary,
  toSearchQuery,
  toSimilarityQuery
} from '@/lib/risk-assessment-library'

const { mockQueryRaw } = vi.hoisted(() => ({ mockQueryRaw: vi.fn() }))
vi.mock('@/lib/prisma', () => ({ default: { $queryRaw: mockQueryRaw } }))

// Flattens a tagged-template call into its SQL text and values
function lastCall(index = 0) {
  const [strings, ...values] = mockQueryRaw.mock.calls[index]
  const parts: string[] = []
  const params: unknown[] = []
  const walk = (texts: readonly string[], items: unknown[]) => {
    texts.forEach((text, i) => {
      parts.push(text)
      const item = items[i]
      if (item && typeof item === 'object' && 'strings' in item) {
        const sql = item as { strings: string[]; values: unknown[] }
        walk(sql.strings, sql.values)
      } else if (i < items.length) params.push(item)
    })
  }
  walk(strings, values)
  return { sql: parts.join(' '), params }
}

beforeEach(() => {
  mockQueryRaw.mockReset()
})

describe('search queries', () => {
  it('matches the start of every word', () => {
    expect(toSearchQuery('Fork  tru')).toBe('fork:* & tru:*')
  })

  it('drops everything that means something to the search syntax', () => {
    expect(toSearchQuery(`a' | !b:* & (c) <-> \\`)).toBe('a:* & b:* & c:*')
    expect(toSearchQuery('  !! ')).toBe('')
  })

  it('matches any longer word when looking for similar ones', () => {
    expect(toSimilarityQuery('Use of a ladder, a LADDER')).toBe('use | ladder')
  })
})

describe('searchRiskAssessmentLibrary', () => {
  it('returns a page of approved library assessments without their content', async () => {
    const item = { id: 'a', title: 'Ladders', reference: 'RA1', hazardCount: 3 }
    mockQueryRaw
      .mockResolvedValueOnce([item])
      .mockResolvedValueOnce([{ total: 41 }])

    const result = await searchRiskAssessmentLibrary({
      query: 'ladder',
      page: 3
    })

    expect(result).toEqual({ items: [item], total: 41, page: 3, pageSize: 20 })
    const { sql, params } = lastCall()
    expect(sql).toContain('"ownerCompanyId" IS NULL')
    expect(sql).toContain(`"approvalStatus" = 'approved'`)
    expect(params).toContain('ladder:*')
    expect(params.slice(-2)).toEqual([20, 40])
  })

  it('lists everything by title when nothing is typed', async () => {
    mockQueryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([{ total: 0 }])
    await searchRiskAssessmentLibrary({ query: ' ' })
    expect(lastCall().sql).not.toContain('@@')
  })
})

describe('findSimilarRiskAssessments', () => {
  it('looks in the library and this company only', async () => {
    mockQueryRaw.mockResolvedValueOnce([])
    await findSimilarRiskAssessments('Forklift loading', 'company-1')
    const { sql, params } = lastCall()
    expect(sql).toContain('"ownerCompanyId" IS NULL')
    expect(sql).toMatch(/"ownerCompanyId" = \s+AND jsonb_typeof/)
    expect(params).toContain('company-1')
    expect(params.at(-1)).toBe(5)
  })

  it('does not search for nothing', async () => {
    expect(await findSimilarRiskAssessments('a !', 'company-1')).toEqual([])
    expect(mockQueryRaw).not.toHaveBeenCalled()
  })
})
