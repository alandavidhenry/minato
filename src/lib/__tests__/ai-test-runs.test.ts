import { beforeEach, describe, expect, it, vi } from 'vitest'

import { findAiModel } from '@/lib/ai-models'
import type { TestRun } from '@/types/ai-test'

import {
  createTestRun,
  deleteTestRun,
  listTestRuns,
  parseTestRun
} from '../ai-test-runs'

const db = vi.hoisted(() => ({
  create: vi.fn(),
  findMany: vi.fn(),
  deleteMany: vi.fn()
}))
vi.mock('@/lib/prisma', () => ({ default: { aiTestRun: db } }))

const RUN: TestRun = {
  brief: {
    activity: 'Welding',
    location: '',
    peopleAtRisk: '',
    equipment: '',
    knownHazards: ''
  },
  draftModel: 'gpt-6.1-terra',
  reviewModel: 'local',
  title: 'Welding',
  content: {
    reference: null,
    processOrActivity: 'Welding',
    notices: [],
    notes: '',
    hazards: [
      {
        id: 'h1',
        hazard: 'Fumes',
        personsAtRisk: 'Welder',
        existingControls: 'Extraction',
        furtherActions: '',
        initialRating: null,
        residualRating: null
      }
    ],
    companyName: null,
    division: null,
    location: null,
    reviewPeriodMonths: 12,
    customReviewDate: null,
    assessment: null,
    reviewedByName: null
  },
  sourceIds: ['t1'],
  model: 'gpt-6.1-terra',
  inputTokens: 1_000_000,
  outputTokens: 0,
  review: {
    addedHazards: ['Fire'],
    concerns: [{ hazard: null, problem: 'Check it' }],
    model: 'local',
    inputTokens: 10,
    outputTokens: 10
  },
  reviewError: null,
  draftMs: 12_000,
  reviewMs: 3000
}

/** A database row as Prisma returns it, with SQL NULL read back as null */
const stored = (data: object) => ({
  id: 'r1',
  createdAt: new Date('2027-01-02T10:00:00Z'),
  ...Object.fromEntries(
    Object.entries(data).map(([key, value]) => [
      key,
      value === 'DbNull' ? null : value
    ])
  )
})

beforeEach(() => {
  vi.resetAllMocks()
  db.create.mockImplementation(async ({ data }) => stored(data))
})

describe('parseTestRun', () => {
  it('keeps a whole run', () => {
    expect(parseTestRun(RUN)).toEqual(RUN)
  })

  it('keeps a run whose check failed', () => {
    const failed = { ...RUN, review: null, reviewError: 'Too slow' }
    expect(parseTestRun(failed)).toEqual(failed)
  })

  it('drops anything extra', () => {
    expect(parseTestRun({ ...RUN, draftCost: 0, extra: 1 })).toEqual(RUN)
  })

  it.each([
    ['nothing', null],
    ['no brief', { ...RUN, brief: undefined }],
    ['no model', { ...RUN, draftModel: '' }],
    ['no title', { ...RUN, title: 1 }],
    ['no content', { ...RUN, content: null }],
    ['a bad hazard', { ...RUN, content: { ...RUN.content, hazards: [null] } }],
    ['a bad notice', { ...RUN, content: { ...RUN.content, notices: [{}] } }],
    ['bad tokens', { ...RUN, inputTokens: 'many' }],
    ['a bad time', { ...RUN, draftMs: null }],
    ['a bad check', { ...RUN, review: { addedHazards: 'Fire' } }]
  ])('refuses %s', (_name, value) => {
    expect(parseTestRun(value)).toBeNull()
  })
})

describe('createTestRun', () => {
  it('fixes the costs and model details when saving', async () => {
    const saved = await createTestRun(RUN, 'o1')
    expect(db.create.mock.calls[0][0].data.createdById).toBe('o1')
    expect(saved).toEqual({
      ...RUN,
      id: 'r1',
      createdAt: '2027-01-02T10:00:00.000Z',
      draftCost: 1,
      reviewCost: 0,
      draftModelInfo: findAiModel('gpt-6.1-terra'),
      reviewModelInfo: null
    })
  })

  it('has no check cost when the check failed', async () => {
    const saved = await createTestRun(
      { ...RUN, review: null, reviewError: 'Too slow' },
      'o1'
    )
    expect(saved.reviewCost).toBeNull()
    expect(saved.review).toBeNull()
  })
})

describe('listTestRuns', () => {
  it('returns the newest first', async () => {
    await createTestRun(RUN, 'o1')
    const row = stored(db.create.mock.calls[0][0].data)
    db.findMany.mockResolvedValue([row])
    const runs = await listTestRuns()
    expect(runs).toHaveLength(1)
    expect(runs[0]).toMatchObject({ id: 'r1', title: 'Welding', draftCost: 1 })
    expect(db.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: { createdAt: 'desc' } })
    )
  })
})

describe('deleteTestRun', () => {
  it.each([
    [1, true],
    [0, false]
  ])('says whether %i row went', async (count, deleted) => {
    db.deleteMany.mockResolvedValue({ count })
    expect(await deleteTestRun('r1')).toBe(deleted)
  })
})
