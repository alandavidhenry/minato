import { describe, expect, it } from 'vitest'

import type { RiskAssessmentContent } from '@/types/risk-assessment'

import {
  addHazard,
  addNotice,
  removeHazard,
  removeNotice,
  setHazardRating,
  setNotice,
  updateHazard,
  updateHeader
} from '../risk-assessment-edit'

const CONTENT: RiskAssessmentContent = {
  reference: 'RA762',
  processOrActivity: 'Work Experience',
  notices: ['First notice'],
  notes: '',
  companyName: 'Tasty Foods Ltd',
  location: null,
  hazards: [
    {
      id: 'h1',
      hazard: 'Moving vehicles',
      personsAtRisk: 'Young person',
      existingControls: 'Keep a clear distance.',
      furtherActions: '',
      initialRating: null,
      residualRating: null
    }
  ],
  reviewPeriodMonths: 12
}

describe('updateHeader', () => {
  it('changes only the header fields given', () => {
    const next = updateHeader(CONTENT, {
      location: 'Warehouse',
      notes: 'Mentor needed'
    })

    expect(next.location).toBe('Warehouse')
    expect(next.notes).toBe('Mentor needed')
    expect(next.companyName).toBe('Tasty Foods Ltd')
    expect(next.hazards).toEqual(CONTENT.hazards)
  })

  it('does not mutate the input', () => {
    updateHeader(CONTENT, { location: 'Warehouse' })
    expect(CONTENT.location).toBeNull()
  })
})

describe('notices', () => {
  it('sets, adds and removes notices by position', () => {
    const edited = setNotice(CONTENT, 0, 'Edited notice')
    expect(edited.notices).toEqual(['Edited notice'])

    const added = addNotice(edited)
    expect(added.notices).toEqual(['Edited notice', ''])

    expect(removeNotice(added, 0).notices).toEqual([''])
  })

  it('ignores a position that does not exist', () => {
    expect(setNotice(CONTENT, 5, 'x').notices).toEqual(['First notice'])
    expect(removeNotice(CONTENT, 5).notices).toEqual(['First notice'])
  })
})

describe('hazards', () => {
  it('adds an empty unrated hazard with a new id', () => {
    const next = addHazard(CONTENT, 'h2')

    expect(next.hazards).toHaveLength(2)
    expect(next.hazards[1]).toEqual({
      id: 'h2',
      hazard: '',
      personsAtRisk: '',
      existingControls: '',
      furtherActions: '',
      initialRating: null,
      residualRating: null
    })
  })

  it('removes a hazard by id', () => {
    expect(removeHazard(CONTENT, 'h1').hazards).toEqual([])
  })

  it('updates text on one hazard and keeps its id', () => {
    const next = updateHazard(CONTENT, 'h1', {
      existingControls: 'Wear hi-vis.'
    })

    expect(next.hazards[0].id).toBe('h1')
    expect(next.hazards[0].existingControls).toBe('Wear hi-vis.')
    expect(next.hazards[0].hazard).toBe('Moving vehicles')
  })

  it('leaves other hazards alone when updating one', () => {
    const content = addHazard(CONTENT, 'h2')
    const next = updateHazard(content, 'h2', { hazard: 'Slips' })

    expect(next.hazards[0]).toBe(content.hazards[0])
    expect(next.hazards[1].hazard).toBe('Slips')
  })
})

describe('setHazardRating', () => {
  it('sets the initial rating and computes nothing (scores are derived on display)', () => {
    const next = setHazardRating(CONTENT, 'h1', 'initialRating', {
      likelihood: 4,
      severity: 3
    })

    expect(next.hazards[0].initialRating).toEqual({
      likelihood: 4,
      severity: 3
    })
    expect(next.hazards[0].residualRating).toBeNull()
  })

  it('sets the residual rating independently', () => {
    const next = setHazardRating(CONTENT, 'h1', 'residualRating', {
      likelihood: 1,
      severity: 2
    })

    expect(next.hazards[0].residualRating).toEqual({
      likelihood: 1,
      severity: 2
    })
    expect(next.hazards[0].initialRating).toBeNull()
  })

  it('clears a rating when given null', () => {
    const rated = setHazardRating(CONTENT, 'h1', 'initialRating', {
      likelihood: 2,
      severity: 2
    })
    const cleared = setHazardRating(rated, 'h1', 'initialRating', null)

    expect(cleared.hazards[0].initialRating).toBeNull()
  })

  it('does not change the rating of another hazard', () => {
    const content = addHazard(CONTENT, 'h2')
    const next = setHazardRating(content, 'h2', 'initialRating', {
      likelihood: 5,
      severity: 5
    })

    expect(next.hazards[0].initialRating).toBeNull()
  })
})
