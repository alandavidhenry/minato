import { describe, expect, it } from 'vitest'

import type {
  ParsedRiskAssessment,
  SanitiseConfig
} from '@/types/risk-assessment-import'

import {
  EMPTY_SANITISE_CONFIG,
  applyClientTerms,
  findSensitiveText,
  sanitiseRiskAssessment
} from '../sanitise'

const CONFIG: SanitiseConfig = {
  ...EMPTY_SANITISE_CONFIG,
  clientTerms: {
    Bimson: '',
    'Cumbria X-Press': 'the company',
    'Mocketts Farm': 'the farm'
  },
  keepCodes: ['GEN', 'AG']
}

function parsed(
  overrides: Partial<ParsedRiskAssessment> = {}
): ParsedRiskAssessment {
  return {
    fileName: 'RA098.06 - Loading Flat Bed Lorries (Bimson).docx',
    reference: 'RA098',
    revision: 6,
    title: 'Loading Flat Bed Lorries (Bimson)',
    content: {
      reference: 'RA098',
      processOrActivity: 'Loading lorries at Bimson yard',
      notices: ['Cumbria X-Press drivers must report to the office'],
      hazards: [
        {
          id: 'h1',
          hazard: 'Falls from trailer',
          personsAtRisk: 'Cumbria X-Press employees',
          existingControls: 'Use the gantry.',
          furtherActions: ''
        }
      ]
    },
    dropped: {
      location: 'Bimson Yard',
      assessedBy: 'AW Safety Management',
      clientDetails: [],
      dates: [],
      ratingCount: 2,
      signatureRowCount: 0
    },
    warnings: [],
    ...overrides
  }
}

describe('applyClientTerms', () => {
  it('removes a bracketed term with its brackets', () => {
    expect(applyClientTerms('Loading Lorries (Bimson)', CONFIG)).toBe(
      'Loading Lorries'
    )
  })

  it('removes a bare term and tidies the spacing', () => {
    expect(applyClientTerms('Loading at Bimson yard', CONFIG)).toBe(
      'Loading at yard'
    )
  })

  it('replaces a term case-insensitively on word boundaries', () => {
    expect(applyClientTerms('CUMBRIA X-PRESS staff', CONFIG)).toBe(
      'the company staff'
    )
    expect(applyClientTerms('Bimsonite', CONFIG)).toBe('Bimsonite')
  })

  it('prefers the longest matching term', () => {
    const config = {
      ...CONFIG,
      clientTerms: { Mocketts: 'X', 'Mocketts Farm': 'the farm' }
    }
    expect(applyClientTerms('Mocketts Farm Cottages', config)).toBe(
      'the farm Cottages'
    )
  })

  it('leaves text alone when no terms are configured', () => {
    expect(applyClientTerms('Paper baler', EMPTY_SANITISE_CONFIG)).toBe(
      'Paper baler'
    )
  })
})

describe('findSensitiveText', () => {
  const none = { ...EMPTY_SANITISE_CONFIG }

  it.each([
    ['postcode', 'Deliver to CA11 9BN today', 'CA11 9BN'],
    ['phone', 'Call 01768 123456 in an emergency', '01768 123456'],
    ['phone', 'Mobile +44 7700 900123', '+44 7700 900123'],
    ['email', 'Email safety@example.co.uk', 'safety@example.co.uk'],
    [
      'company-name',
      'Supplied by Penrith Plant Hire Ltd.',
      'Penrith Plant Hire Ltd'
    ],
    ['company-name', 'WM Clark & Sons yard', 'WM Clark & Sons']
  ])('flags a %s', (kind, text, match) => {
    expect(findSensitiveText(text, 'notices[0]', none)).toContainEqual({
      kind,
      field: 'notices[0]',
      match
    })
  })

  it('does not flag ordinary safety text', () => {
    expect(
      findSensitiveText(
        'Keep 2 metres away. Use PPE (gloves) and check every 15 minutes.',
        'x',
        none
      )
    ).toEqual([])
  })
})

describe('sanitiseRiskAssessment', () => {
  it('applies client terms to the title and all content, recording each change', () => {
    const result = sanitiseRiskAssessment(parsed(), CONFIG)

    expect(result.title).toBe('Loading Flat Bed Lorries')
    expect(result.content.processOrActivity).toBe('Loading lorries at yard')
    expect(result.content.notices).toEqual([
      'the company drivers must report to the office'
    ])
    expect(result.content.hazards[0].personsAtRisk).toBe(
      'the company employees'
    )
    expect(result.changes).toEqual([
      {
        field: 'title',
        before: 'Loading Flat Bed Lorries (Bimson)',
        after: 'Loading Flat Bed Lorries'
      },
      {
        field: 'processOrActivity',
        before: 'Loading lorries at Bimson yard',
        after: 'Loading lorries at yard'
      },
      {
        field: 'notices[0]',
        before: 'Cumbria X-Press drivers must report to the office',
        after: 'the company drivers must report to the office'
      },
      {
        field: 'hazards[h1].personsAtRisk',
        before: 'Cumbria X-Press employees',
        after: 'the company employees'
      }
    ])
  })

  it('uses a title override for the file', () => {
    const result = sanitiseRiskAssessment(parsed(), {
      ...CONFIG,
      titles: {
        'RA098.06 - Loading Flat Bed Lorries (Bimson).docx':
          'Loading Flat Bed Lorries – General'
      }
    })

    expect(result.title).toBe('Loading Flat Bed Lorries – General')
    expect(result.changes[0]).toEqual({
      field: 'title',
      before: 'Loading Flat Bed Lorries (Bimson)',
      after: 'Loading Flat Bed Lorries – General'
    })
  })

  it('flags bracketed title codes that are not on the keep list', () => {
    const result = sanitiseRiskAssessment(
      parsed({ title: 'Yard (GEN) (CXP)' }),
      EMPTY_SANITISE_CONFIG
    )
    const codes = result.flags
      .filter((f) => f.kind === 'bracketed-code')
      .map((f) => f.match)

    expect(codes).toEqual(['GEN', 'CXP'])
    expect(
      sanitiseRiskAssessment(parsed({ title: 'Yard (GEN)' }), CONFIG).flags
    ).not.toContainEqual(expect.objectContaining({ kind: 'bracketed-code' }))
  })

  it('flags a named assessor or client detail that appears in the text', () => {
    const result = sanitiseRiskAssessment(
      parsed({
        dropped: {
          ...parsed().dropped,
          assessedBy: 'Jo Smith',
          clientDetails: ['Haulage Depot']
        },
        content: {
          ...parsed().content!,
          notices: ['Report to Jo Smith at the Haulage Depot']
        }
      }),
      EMPTY_SANITISE_CONFIG
    )

    expect(result.flags).toContainEqual({
      kind: 'assessor-name',
      field: 'notices[0]',
      match: 'Jo Smith'
    })
    expect(result.flags).toContainEqual({
      kind: 'client-detail',
      field: 'notices[0]',
      match: 'Haulage Depot'
    })
  })

  it('does not treat the consultancy as a named assessor', () => {
    const result = sanitiseRiskAssessment(
      parsed({
        content: {
          ...parsed().content!,
          notices: ['Contact AW Safety Management for advice']
        }
      }),
      CONFIG
    )

    expect(result.flags).not.toContainEqual(
      expect.objectContaining({ kind: 'assessor-name' })
    )
  })

  it('flags a non-generic location found in the text', () => {
    const result = sanitiseRiskAssessment(
      parsed({
        dropped: { ...parsed().dropped, location: 'Ulting' },
        content: { ...parsed().content!, notices: ['Ulting car park'] }
      }),
      EMPTY_SANITISE_CONFIG
    )

    expect(result.flags).toContainEqual({
      kind: 'client-detail',
      field: 'notices[0]',
      match: 'Ulting'
    })
  })

  it('throws for a file the parser could not read', () => {
    expect(() =>
      sanitiseRiskAssessment(parsed({ content: null }), CONFIG)
    ).toThrow()
  })
})
