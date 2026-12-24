import { describe, expect, it } from 'vitest'

import type { RiskAssessmentContent } from '@/types/risk-assessment'

import {
  formatReviewPeriod,
  headerFields,
  notesLines,
  ratingDisplay,
  signatureBlocksOf
} from '../risk-assessment-view'

const LIBRARY: RiskAssessmentContent = {
  reference: 'RA762',
  processOrActivity: 'Young Persons / Work Experience Placement',
  notices: [],
  hazards: []
}

describe('formatReviewPeriod', () => {
  it.each([
    [24, '2 years'],
    [12, '1 year'],
    [18, '18 months'],
    [6, '6 months']
  ])('formats %i months as %s', (months, text) => {
    expect(formatReviewPeriod(months)).toBe(text)
  })

  it.each([null, undefined, 0])('is empty for %p', (months) => {
    expect(formatReviewPeriod(months)).toBe('')
  })
})

describe('headerFields', () => {
  it('lists the six header fields in the agreed order (D13)', () => {
    expect(headerFields(LIBRARY).map((f) => f.label)).toEqual([
      'Location',
      'Assessment of Process / Risk',
      'Reference Number',
      'Date of Assessment / Last Review',
      'Maximum Review Period',
      'Assessed By'
    ])
  })

  it('leaves location, date and assessor blank on a library RA (D14)', () => {
    const values = headerFields({ ...LIBRARY, reviewPeriodMonths: 24 })
    expect(values.map((f) => f.value)).toEqual([
      '',
      'Young Persons / Work Experience Placement',
      'RA762',
      '',
      '2 years',
      ''
    ])
  })

  it('fills the completion fields on a company RA', () => {
    const values = headerFields({
      ...LIBRARY,
      location: 'Yard',
      assessment: {
        assessedById: 'u1',
        assessedByName: 'Sam Lee',
        assessedAt: '2026-12-24T09:30:00.000Z'
      }
    })

    expect(values[0].value).toBe('Yard')
    expect(values[3].value).toBe('24/12/2026')
    expect(values[5].value).toBe('Sam Lee')
  })
})

describe('notesLines', () => {
  it('returns non-empty lines in order', () => {
    expect(
      notesLines({ ...LIBRARY, notes: 'First note\n\n  Second note  \n' })
    ).toEqual(['First note', 'Second note'])
  })

  it('is empty when there are no notes', () => {
    expect(notesLines({ ...LIBRARY, notes: '' })).toEqual([])
    expect(notesLines(LIBRARY)).toEqual([])
  })
})

describe('signatureBlocksOf', () => {
  it('shows one blank block when the template has none', () => {
    expect(signatureBlocksOf(LIBRARY)).toEqual([{ role: null }])
  })

  it('keeps one or two blocks with their roles', () => {
    const two = [{ role: 'Mentor / Manager' }, { role: 'Young person' }]
    expect(signatureBlocksOf({ ...LIBRARY, signatureBlocks: two })).toEqual(two)
  })

  it('never shows more than two', () => {
    const three = [{ role: 'A' }, { role: 'B' }, { role: 'C' }]
    expect(
      signatureBlocksOf({ ...LIBRARY, signatureBlocks: three })
    ).toHaveLength(2)
  })
})

describe('ratingDisplay', () => {
  it('is unrated without a rating', () => {
    expect(ratingDisplay(null)).toEqual({ kind: 'unrated' })
    expect(ratingDisplay(undefined)).toEqual({ kind: 'unrated' })
  })

  it('gives the score and band of a rating', () => {
    const display = ratingDisplay({ likelihood: 4, severity: 4 })
    expect(display).toMatchObject({
      kind: 'rated',
      score: 16,
      band: { id: 'tolerable' }
    })
  })
})
