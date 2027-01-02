import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  failAiGeneration,
  finishAiGeneration,
  getAiAllowance,
  getAiDraftInfo,
  reserveAiGeneration
} from '@/lib/ai-usage'

const { db } = vi.hoisted(() => ({
  db: {
    $executeRaw: vi.fn(),
    $transaction: vi.fn(),
    customerCompany: { findUnique: vi.fn() },
    aiGeneration: {
      count: vi.fn(),
      create: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn()
    },
    documentTemplate: { findMany: vi.fn() }
  }
}))
vi.mock('@/lib/prisma', () => ({ default: db }))

const NOW = new Date('2027-03-20T12:00:00Z')
const reserve = () =>
  reserveAiGeneration({ companyId: 'c1', userId: 'u1', kind: 'ra-draft' }, NOW)

beforeEach(() => {
  vi.resetAllMocks()
  db.$transaction.mockImplementation((run: (tx: typeof db) => unknown) =>
    run(db)
  )
  db.customerCompany.findUnique.mockResolvedValue({ plan: 'trial' })
  db.aiGeneration.create.mockResolvedValue({ id: 'g1' })
})

describe('getAiDraftInfo', () => {
  it('is null for one a person wrote', async () => {
    db.aiGeneration.findFirst.mockResolvedValue(null)
    expect(await getAiDraftInfo('t1', 'c1')).toBeNull()
  })

  it.each([
    [{ title: 'Before checks existed' }, undefined],
    [{ review: null }, null],
    [
      { review: { addedHazards: ['Fire'], concerns: [], model: 'secret' } },
      { addedHazards: ['Fire'], concerns: [] }
    ]
  ])('reports the check stored in %j', async (result, review) => {
    db.aiGeneration.findFirst.mockResolvedValue({
      createdAt: NOW,
      sourceIds: [],
      result
    })
    db.documentTemplate.findMany.mockResolvedValue([])
    expect((await getAiDraftInfo('t1', 'c1'))?.review).toEqual(review)
  })

  it('names sources from the library or this company only', async () => {
    db.aiGeneration.findFirst.mockResolvedValue({
      createdAt: NOW,
      sourceIds: ['RA1', 'own']
    })
    db.documentTemplate.findMany.mockResolvedValue([
      { title: 'Forklift', riskAssessment: { reference: 'RA1' } },
      { title: 'Ours', riskAssessment: null }
    ])
    expect(await getAiDraftInfo('t1', 'c1')).toEqual({
      createdAt: NOW.toISOString(),
      sources: [
        { title: 'Forklift', reference: 'RA1' },
        { title: 'Ours', reference: null }
      ]
    })
    expect(db.aiGeneration.findFirst.mock.calls[0][0].where).toEqual({
      templateId: 't1',
      customerCompanyId: 'c1',
      status: 'succeeded'
    })
    expect(db.documentTemplate.findMany.mock.calls[0][0].where).toEqual({
      id: { in: ['RA1', 'own'] },
      OR: [{ ownerCompanyId: null }, { ownerCompanyId: 'c1' }]
    })
  })
})

describe('reserveAiGeneration', () => {
  it('locks before counting, then takes a use', async () => {
    db.aiGeneration.count.mockResolvedValue(4)
    expect(await reserve()).toEqual({ ok: true, id: 'g1', used: 5, limit: 5 })
    expect(db.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
      db.aiGeneration.count.mock.invocationCallOrder[0]
    )
  })

  it('refuses at the limit', async () => {
    db.aiGeneration.count.mockResolvedValue(5)
    expect(await reserve()).toEqual({ ok: false, used: 5, limit: 5 })
    expect(db.aiGeneration.create).not.toHaveBeenCalled()
  })

  it('counts this month, leaving out failures and abandoned requests', async () => {
    db.aiGeneration.count.mockResolvedValue(0)
    await reserve()
    expect(db.aiGeneration.count.mock.calls[0][0].where).toEqual({
      customerCompanyId: 'c1',
      kind: 'ra-draft',
      createdAt: { gte: new Date('2027-03-01T00:00:00Z') },
      OR: [
        { status: 'succeeded' },
        {
          status: 'pending',
          createdAt: { gte: new Date('2027-03-20T11:50:00Z') }
        }
      ]
    })
  })
})

describe('getAiAllowance', () => {
  it('uses the limit for the plan and kind', async () => {
    db.aiGeneration.count.mockResolvedValue(3)
    db.customerCompany.findUnique.mockResolvedValue({ plan: 'full' })
    expect(await getAiAllowance('c1', 'questions')).toEqual({
      used: 3,
      limit: 200
    })
  })
})

describe('settling', () => {
  it('records success', async () => {
    await finishAiGeneration('g1', {
      model: 'm',
      inputTokens: 1,
      outputTokens: 2
    })
    expect(db.aiGeneration.update.mock.calls[0][0]).toMatchObject({
      where: { id: 'g1' },
      data: { status: 'succeeded', model: 'm' }
    })
  })

  it('never lets a failed release hide the original error', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    db.aiGeneration.update.mockRejectedValue(new Error('db'))
    await expect(failAiGeneration('g1')).resolves.toBeUndefined()
    log.mockRestore()
  })
})
