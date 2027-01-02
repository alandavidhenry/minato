import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { RiskAssessmentContent } from '@/types/risk-assessment'

import { generateRiskAssessment } from '../risk-assessment-generation'
import {
  findPlainFaults,
  findUncovered,
  reviewDraft
} from '../risk-assessment-review'

const { mockRequest } = vi.hoisted(() => ({ mockRequest: vi.fn() }))
vi.mock('../ai-client', () => ({ requestJson: mockRequest }))
vi.mock('../risk-assessment-library', () => ({
  findSimilarRiskAssessments: vi.fn().mockResolvedValue([])
}))

const BRIEF = {
  activity: 'Unloading a lorry',
  location: '',
  peopleAtRisk: '',
  equipment: 'Forklift',
  knownHazards: ''
}
const hazard = (name: string, existingControls = 'Train drivers') => ({
  id: name,
  hazard: name,
  personsAtRisk: 'Staff',
  existingControls,
  furtherActions: ''
})
const CONTENT: RiskAssessmentContent = {
  processOrActivity: 'Unloading',
  notices: [],
  hazards: [hazard('Struck by forklift')]
}
const USAGE = { model: 'checker', inputTokens: 30, outputTokens: 20 }

beforeEach(() => {
  mockRequest.mockReset()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('reviewDraft', () => {
  it('adds missed hazards at the end, never rated', async () => {
    mockRequest.mockResolvedValue({
      ...USAGE,
      data: {
        missingHazards: [
          {
            ...hazard('Gas leak'),
            initialRating: { likelihood: 1, severity: 1 }
          },
          hazard('struck by Forklift')
        ],
        concerns: []
      }
    })
    const result = await reviewDraft(BRIEF, CONTENT, 'gpt-6-luna')

    expect(result.content.hazards.map((h) => h.hazard)).toEqual([
      'Struck by forklift',
      'Gas leak'
    ])
    expect(result.content.hazards[1].initialRating).toBeNull()
    expect(result.addedHazards).toEqual(['Gas leak'])
    expect(result).toMatchObject(USAGE)
    // The draft it was given is left alone
    expect(CONTENT.hazards).toHaveLength(1)
  })

  it('gives the checker the brief, the draft and the chosen model', async () => {
    mockRequest.mockResolvedValue({
      ...USAGE,
      data: { missingHazards: [], concerns: [] }
    })
    await reviewDraft(BRIEF, CONTENT, 'gpt-6-luna')
    const request = mockRequest.mock.calls[0][0]
    expect(request).toMatchObject({ kind: 'ra-review', model: 'gpt-6-luna' })
    expect(request.user).toContain('Unloading a lorry')
    expect(request.user).toContain('1. Hazard: Struck by forklift')
  })

  it('names the hazard each concern is about', async () => {
    mockRequest.mockResolvedValue({
      ...USAGE,
      data: {
        missingHazards: [],
        concerns: [
          { hazardNumber: 1, problem: 'Too vague' },
          { hazardNumber: 0, problem: 'No rescue plan' },
          { hazardNumber: 99, problem: 'Out of range' },
          { hazardNumber: 1, problem: '' }
        ]
      }
    })
    expect((await reviewDraft(BRIEF, CONTENT)).concerns).toEqual([
      { hazard: 'Struck by forklift', problem: 'Too vague' },
      { hazard: null, problem: 'No rescue plan' },
      { hazard: null, problem: 'Out of range' }
    ])
  })

  it('flags listed equipment the model let through', async () => {
    mockRequest.mockResolvedValue({
      ...USAGE,
      data: { missingHazards: [], concerns: [] }
    })
    const brief = { ...BRIEF, equipment: 'Forklifts, LPG cylinders' }
    expect((await reviewDraft(brief, CONTENT)).concerns).toEqual([
      {
        hazard: null,
        problem: 'The brief names "LPG cylinders", but no hazard mentions it.'
      }
    ])
  })

  it('does not pass off a useless answer as a clean check', async () => {
    mockRequest.mockResolvedValue({ ...USAGE, data: { result: 'fine' } })
    await expect(reviewDraft(BRIEF, CONTENT)).rejects.toThrow('no usable check')
  })
})

describe('findUncovered', () => {
  it.each([
    ['', []],
    ['ladder', []],
    ['Ladders and bucket; bleach\nhose', ['bucket', 'bleach', 'hose']]
  ])('reads %j', (equipment, missing) => {
    const found = findUncovered(equipment, [hazard('Fall from a ladder')])
    expect(found.map(({ problem }) => problem.split('"')[1])).toEqual(missing)
  })
})

describe('findPlainFaults', () => {
  it.each([
    ['', 'No controls'],
    ['See RA045', 'another risk assessment'],
    ['Low risk if trained', 'level of risk']
  ])('spots %j', (controls, problem) => {
    expect(findPlainFaults([hazard('Fire', controls)])).toEqual([
      { hazard: 'Fire', problem: expect.stringContaining(problem) }
    ])
  })

  it('accepts an ordinary control', () => {
    expect(
      findPlainFaults([hazard('Fire', 'Keep people out of high-risk areas')])
    ).toEqual([])
  })
})

describe('generateRiskAssessment', () => {
  const DRAFTED = {
    model: 'drafter',
    inputTokens: 1,
    outputTokens: 2,
    data: { title: 'Lorry', hazards: [hazard('Struck by forklift')] }
  }

  it('drafts with one model and checks with the other', async () => {
    mockRequest.mockResolvedValueOnce(DRAFTED).mockResolvedValueOnce({
      ...USAGE,
      data: { missingHazards: [hazard('Gas leak')], concerns: [] }
    })
    const result = await generateRiskAssessment(BRIEF, null, {
      draft: 'a',
      review: 'b'
    })
    expect(mockRequest.mock.calls.map(([request]) => request.model)).toEqual([
      'a',
      'b'
    ])
    expect(result.content.hazards).toHaveLength(2)
    expect(result.model).toBe('drafter')
    expect(result.review).toEqual({
      ...USAGE,
      addedHazards: ['Gas leak'],
      concerns: []
    })
  })

  it('keeps the draft when the check fails', async () => {
    mockRequest
      .mockResolvedValueOnce(DRAFTED)
      .mockRejectedValueOnce(new Error('Too slow'))
    const result = await generateRiskAssessment(BRIEF, null)
    expect(result.content.hazards).toHaveLength(1)
    expect(result.review).toBeNull()
    expect(result.reviewError).toBe('Too slow')
  })

  it('fails when the draft fails', async () => {
    mockRequest.mockRejectedValue(new Error('No model'))
    await expect(generateRiskAssessment(BRIEF, null)).rejects.toThrow(
      'No model'
    )
  })
})
