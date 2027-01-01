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
  reviewPeriodMonths: 24
}

function render(content: RiskAssessmentContent) {
  return renderToStaticMarkup(<RiskAssessmentView content={content} />)
}

describe('RiskAssessmentView', () => {
  it('shows the header fields in the agreed order, with the reference', () => {
    const html = render(LIBRARY)

    for (const label of [
      'Company name',
      'Division',
      'Location',
      'Activity / task',
      'Reference Number',
      'Next review date',
      'Maximum Review Period',
      'Assessed By',
      'Reviewed By'
    ]) {
      expect(html).toContain(label)
    }
    expect(html).toContain('RA762')
    expect(html).toContain('2 years')
  })

  it('shows the customer notes in the Notes field', () => {
    const html = render(LIBRARY)

    expect(html).toContain('Notes')
    expect(html).toContain('Mentor needed')
    expect(html).toContain('See also H&amp;S Management System 03.038')
  })

  it('shows an empty Notes field when there are no notes', () => {
    const html = render({ ...LIBRARY, notes: '' })

    expect(html).toContain('Notes')
    expect(html).not.toContain('Mentor needed')
  })

  it('shows notices above the table', () => {
    expect(render(LIBRARY)).toContain('Any queries go to Line Management')
  })

  it('has the Likelihood, Severity and Total risk columns for both ratings', () => {
    const html = render(LIBRARY)

    expect(html).toContain('Hazard and how harm can occur')
    expect(html).toContain('Risk control measures')
    expect(html).toContain('Further actions to control (optional)')
    expect(html).toContain('Likelihood')
    expect(html).toContain('Severity')
    expect(html).toContain('Total risk')
  })

  it('marks library hazards as unrated and has no band legend', () => {
    const html = render(LIBRARY)

    expect(html).toContain('Unrated')
    expect(html).not.toContain('Total risk bands')
  })

  it('shows the score and band of a rated hazard, with a legend', () => {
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

    expect(html).toContain('Tolerable')
    expect(html).toContain('Acceptable')
    expect(html).toContain('Total risk bands')
  })

  it('colours only the Total risk cell by band', () => {
    const html = render({
      ...LIBRARY,
      hazards: [
        {
          ...LIBRARY.hazards[0],
          initialRating: { likelihood: 5, severity: 5 }
        }
      ]
    })

    const coloured = html.match(/<td[^>]*bg-risk-[^>]*>[\s\S]*?<\/td>/g) ?? []
    expect(coloured).toHaveLength(1)
    expect(coloured[0]).toContain('Unacceptable')
  })

  it('shows no signature footer', () => {
    const html = render(LIBRARY)

    expect(html).not.toContain('Print name')
    expect(html).not.toContain('Signed')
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

describe('RiskAssessmentView when signing', () => {
  const completed: RiskAssessmentContent = {
    ...LIBRARY,
    assessment: {
      assessedById: 'u1',
      assessedByName: 'Sam Lee',
      assessedAt: '2026-12-27T09:30:00.000Z'
    }
  }

  it('shows a given review date in place of the worked out one', () => {
    const html = renderToStaticMarkup(
      <RiskAssessmentView
        content={completed}
        reviewDueAt='2029-05-06T00:00:00.000Z'
      />
    )

    expect(html).toContain('06/05/2029')
    expect(html).not.toContain('27/12/2028')
  })

  it('can show every hazard as a card, without the wide table', () => {
    const html = renderToStaticMarkup(
      <RiskAssessmentView content={completed} layout='cards' />
    )

    expect(html).toContain('Moving vehicles')
    expect(html).not.toContain('<table')
    expect(html).not.toContain('md:hidden')
  })
})
