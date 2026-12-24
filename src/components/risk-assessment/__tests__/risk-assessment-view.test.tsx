import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { RiskAssessmentContent } from '@/types/risk-assessment'

import { RiskAssessmentView } from '../risk-assessment-view'

const LIBRARY: RiskAssessmentContent = {
  reference: 'RA762',
  processOrActivity: 'Young Persons / Work Experience Placement',
  notices: ['Any queries go to Line Management'],
  notes: 'Mentor needed\nSee also H&S Management System 03.038',
  hazards: [
    {
      id: 'h1',
      hazard: 'Moving vehicles',
      personsAtRisk: 'Young person',
      existingControls: 'Keep a clear distance.',
      furtherActions: 'Monitor.'
    }
  ],
  reviewPeriodMonths: 24,
  signatureBlocks: [
    { role: 'Young / Work Experience Person' },
    { role: 'Mentor / Manager' }
  ]
}

function render(content: RiskAssessmentContent) {
  return renderToStaticMarkup(<RiskAssessmentView content={content} />)
}

describe('RiskAssessmentView', () => {
  it('shows the six header fields with the reference and review period', () => {
    const html = render(LIBRARY)

    for (const label of [
      'Location',
      'Assessment of Process / Risk',
      'Reference Number',
      'Date of Assessment / Last Review',
      'Maximum Review Period',
      'Assessed By'
    ]) {
      expect(html).toContain(label)
    }
    expect(html).toContain('RA762')
    expect(html).toContain('2 years')
  })

  it('shows notes and notices, one line per note', () => {
    const html = render(LIBRARY)

    expect(html).toContain('Mentor needed')
    expect(html).toContain('See also H&amp;S Management System 03.038')
    expect(html).toContain('Any queries go to Line Management')
  })

  it('marks library hazards as unrated and has no band legend', () => {
    const html = render(LIBRARY)

    expect(html).toContain('Unrated – complete for your company to rate')
    expect(html).not.toContain('Risk bands')
  })

  it('shows the band and score of a rated hazard, with a legend', () => {
    const html = render({
      ...LIBRARY,
      hazards: [
        {
          ...LIBRARY.hazards[0],
          initialRating: { likelihood: 4, severity: 4 },
          residualRating: { likelihood: 2, severity: 2 }
        }
      ]
    })

    expect(html).toContain('Tolerable (16)')
    expect(html).toContain('Acceptable (4)')
    expect(html).toContain('Risk bands')
  })

  it('shows one blank signature block per role, with no data', () => {
    const html = render(LIBRARY)

    expect(html).toContain('Young / Work Experience Person')
    expect(html).toContain('Mentor / Manager')
    expect(html.match(/Print name/g)).toHaveLength(2)
  })

  it('uses semantic colour tokens, never palette classes', () => {
    const html = render({
      ...LIBRARY,
      hazards: [
        { ...LIBRARY.hazards[0], initialRating: { likelihood: 5, severity: 5 } }
      ]
    })

    expect(html).toMatch(/bg-risk-unacceptable/)
    expect(html).not.toMatch(
      /\b(bg|text|border)-(red|green|yellow|amber|orange|blue|gray|slate)-\d/
    )
  })
})
