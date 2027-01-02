import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  draftRiskAssessment,
  parseBrief,
  type DraftBrief
} from '@/lib/risk-assessment-draft'
import { getCompletionIssues, isRiskAssessmentContent } from '@/lib/risk-matrix'

const { mockFindSimilar } = vi.hoisted(() => ({ mockFindSimilar: vi.fn() }))
vi.mock('@/lib/risk-assessment-library', () => ({
  findSimilarRiskAssessments: mockFindSimilar
}))

const BRIEF: DraftBrief = {
  activity: 'Cleaning gutters',
  location: 'Depot roof',
  peopleAtRisk: '',
  equipment: 'Ladder',
  knownHazards: ''
}
const COMPANY = { id: 'c1', name: 'Acme' }
const HAZARD = {
  hazard: 'Fall from height',
  personsAtRisk: 'Maintenance staff',
  existingControls: 'Use a ladder stabiliser',
  furtherActions: ''
}
const mockFetch = vi.fn()

function reply(content: unknown) {
  mockFetch.mockResolvedValue({
    ok: true,
    json: async () => ({
      model: 'draft-model',
      usage: { prompt_tokens: 900, completion_tokens: 300 },
      choices: [{ message: { content: JSON.stringify(content) } }]
    })
  })
}
const sentBody = () => JSON.parse(mockFetch.mock.calls[0][1].body)

beforeEach(() => {
  vi.stubEnv('AI_FOUNDRY_ENDPOINT', 'https://ai.example.com')
  vi.stubEnv('AI_FOUNDRY_KEY', 'fake-key')
  vi.stubEnv('AI_FOUNDRY_DEPLOYMENT_NAME', 'small')
  vi.stubEnv('AI_FOUNDRY_RA_DEPLOYMENT_NAME', '')
  vi.stubGlobal('fetch', mockFetch)
  mockFindSimilar.mockResolvedValue([])
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.resetAllMocks()
})

describe('parseBrief', () => {
  it('trims fields and fills in the ones left out', () => {
    expect(parseBrief({ activity: ' Welding ' })).toEqual({
      activity: 'Welding',
      location: '',
      peopleAtRisk: '',
      equipment: '',
      knownHazards: ''
    })
  })

  it.each([
    null,
    'text',
    {},
    { activity: '  ' },
    { activity: 'a'.repeat(301) },
    { activity: 'a', equipment: 5 }
  ])('refuses %j', (value) => {
    expect(parseBrief(value)).toBeNull()
  })
})

describe('draftRiskAssessment', () => {
  it('leaves every rating blank, whatever the model returns', async () => {
    reply({
      title: 'Gutter cleaning',
      processOrActivity: 'Clearing gutters',
      notices: ['Stop in high wind'],
      hazards: [
        {
          ...HAZARD,
          initialRating: { likelihood: 1, severity: 1 },
          residualRating: { likelihood: 1, severity: 1 }
        }
      ],
      assessment: { assessedByName: 'AI' }
    })
    const { title, content, ...usage } = await draftRiskAssessment(
      BRIEF,
      COMPANY
    )

    expect(title).toBe('Gutter cleaning')
    expect(isRiskAssessmentContent(content)).toBe(true)
    expect(content.assessment).toBeNull()
    expect(content.hazards[0]).toMatchObject({
      ...HAZARD,
      initialRating: null,
      residualRating: null
    })
    expect(getCompletionIssues(content)).toHaveLength(2)
    expect(content).toMatchObject({
      companyName: 'Acme',
      location: 'Depot roof'
    })
    expect(usage).toEqual({
      model: 'draft-model',
      inputTokens: 900,
      outputTokens: 300,
      sourceIds: []
    })
  })

  it('shows the model similar assessments, but not who made them', async () => {
    mockFindSimilar.mockResolvedValue([
      {
        id: 'RA1',
        title: 'Working at height',
        content: {
          processOrActivity: 'Ladders',
          notices: [],
          companyName: 'Private Co',
          hazards: [{ id: 'h', ...HAZARD }],
          assessment: { assessedByName: 'Jo Bloggs' }
        }
      }
    ])
    reply({ title: 'T', hazards: [HAZARD] })
    const { sourceIds } = await draftRiskAssessment(BRIEF, COMPANY)

    expect(mockFindSimilar).toHaveBeenCalledWith(
      expect.stringContaining('Cleaning gutters Ladder'),
      'c1'
    )
    expect(sourceIds).toEqual(['RA1'])
    const sent = JSON.stringify(sentBody())
    expect(sent).toContain('Working at height')
    expect(sent).not.toMatch(/Jo Bloggs|Private Co|Acme/)
  })

  it('leaves references to other assessments out of the examples', async () => {
    mockFindSimilar.mockResolvedValue([
      {
        id: 'RA1',
        title: 'Loading lorries',
        content: {
          processOrActivity: 'Loading',
          notices: [],
          hazards: [
            {
              ...HAZARD,
              existingControls:
                'Use a banksman. See also RA020 – Work at Height.\nWear gloves\nSee RA 023 Manual Handling',
              furtherActions: 'See RA015'
            },
            {
              ...HAZARD,
              hazard: 'Forklift trucks',
              existingControls: 'See RA045 for control measures.'
            }
          ]
        }
      }
    ])
    reply({ title: 'T', hazards: [HAZARD] })
    await draftRiskAssessment(BRIEF, COMPANY)

    const sent = sentBody().messages[1].content
    expect(sent).toContain('Existing controls: Use a banksman.\nWear gloves\n')
    expect(sent).not.toMatch(/RA ?\d|Work at Height|Manual Handling/)
    // Nothing is left to learn from a hazard that only points elsewhere
    expect(sent).not.toContain('Forklift trucks')
  })

  it('uses the drafting model when one is set', async () => {
    vi.stubEnv('AI_FOUNDRY_RA_DEPLOYMENT_NAME', 'strong')
    reply({ title: 'T', hazards: [HAZARD] })
    await draftRiskAssessment(BRIEF, COMPANY)
    expect(sentBody().model).toBe('strong')
    expect(sentBody()).not.toHaveProperty('temperature')
  })

  it('drops empty hazards, caps the number and accepts lists as text', async () => {
    reply({
      hazards: [
        { hazard: ' ' },
        null,
        ...Array.from({ length: 40 }, () => ({
          hazard: 'Slip',
          existingControls: ['Clean up', 'Signs']
        }))
      ]
    })
    const { title, content } = await draftRiskAssessment(BRIEF, COMPANY)
    expect(title).toBe('Cleaning gutters')
    expect(content.hazards).toHaveLength(30)
    expect(content.hazards[0].existingControls).toBe('Clean up\nSigns')
    expect(new Set(content.hazards.map((h) => h.id)).size).toBe(30)
  })

  it.each([{}, { hazards: 'none' }, { hazards: [] }, null])(
    'fails when there is nothing usable in %j',
    async (content) => {
      reply(content)
      await expect(draftRiskAssessment(BRIEF, COMPANY)).rejects.toThrow(
        'no usable hazards'
      )
    }
  )

  it('fails when the service does', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 500,
      statusText: 'Error',
      text: async () => ''
    })
    await expect(draftRiskAssessment(BRIEF, COMPANY)).rejects.toThrow('500')
  })
})
