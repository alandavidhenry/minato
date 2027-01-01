import { describe, expect, it } from 'vitest'

import { extractTextFromPdfBuffer } from '@/lib/document-text-extraction'
import type { RiskAssessmentContent } from '@/types/risk-assessment'

import { generateRiskAssessmentPDF } from '../risk-assessment-pdf'

const LIBRARY: RiskAssessmentContent = {
  reference: 'RA001',
  processOrActivity: 'Running sausage machine',
  notices: ['Any queries go to Line Management'],
  notes: '',
  reviewPeriodMonths: 12,
  hazards: [
    {
      id: 'h1',
      hazard: 'Entanglement',
      personsAtRisk: 'Operators',
      existingControls: 'Guards fitted',
      furtherActions: 'Test interlocks'
    }
  ]
}

const COMPLETED: RiskAssessmentContent = {
  ...LIBRARY,
  companyName: 'Tasty Foods Ltd',
  division: 'Labs',
  location: 'Warehouse',
  customReviewDate: null,
  reviewedByName: 'Pat Doe',
  notes: 'Customer note',
  assessment: {
    assessedById: 'user_1',
    assessedByName: 'Sam Lee',
    assessedAt: '2026-12-27T09:30:00.000Z'
  },
  hazards: [
    {
      ...LIBRARY.hazards[0],
      initialRating: { likelihood: 4, severity: 4 },
      residualRating: { likelihood: 2, severity: 2 }
    }
  ]
}

describe('generateRiskAssessmentPDF', () => {
  it('renders a PDF for an unrated library RA', async () => {
    const buffer = await generateRiskAssessmentPDF({ content: LIBRARY })

    expect(buffer.subarray(0, 4).toString()).toBe('%PDF')
  })

  it('renders a PDF for a completed company RA with a version', async () => {
    const buffer = await generateRiskAssessmentPDF({
      content: COMPLETED,
      version: 3
    })

    expect(buffer.subarray(0, 4).toString()).toBe('%PDF')
    expect(buffer.length).toBeGreaterThan(1000)
  })

  it('shows the given review date as the next review date', async () => {
    const text = await extractTextFromPdfBuffer(
      await generateRiskAssessmentPDF({
        content: COMPLETED,
        reviewDueAt: '2029-05-06T00:00:00.000Z'
      })
    )

    expect(text).toContain('06/05/2029')
    expect(text).not.toContain('27/12/2027')
  }, 15000)
})
