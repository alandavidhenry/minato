import { describe, expect, it } from 'vitest'

import type { TemplateSnapshot } from '@/types/template-version-history'

import {
  diffTemplateSnapshots,
  hasTemplateContentChanged
} from '../template-version-diff'

describe('hasTemplateContentChanged', () => {
  const before = {
    title: 'Farmyard Safety Checklist',
    description: 'Annual review',
    formSchema: null,
    questions: null,
    category: 'General',
    sourceType: 'form',
    uploadMode: null,
    sourceDocBlobPath: null,
    sourceDocOriginalBlobPath: null,
    sourceDocFileName: null,
    riskAssessment: null
  }

  it('is false when no content fields are in the update', () => {
    expect(hasTemplateContentChanged(before, {})).toBe(false)
  })

  it('is false when a content field is sent with its existing value', () => {
    expect(
      hasTemplateContentChanged(before, {
        title: 'Farmyard Safety Checklist',
        description: 'Annual review',
        formSchema: null,
        questions: null
      })
    ).toBe(false)
  })

  it('treats an undefined stored value as null', () => {
    expect(
      hasTemplateContentChanged(
        { ...before, description: undefined },
        { description: null }
      )
    ).toBe(false)
  })

  it('is true when the title changes', () => {
    expect(hasTemplateContentChanged(before, { title: 'New title' })).toBe(true)
  })

  it('is true when the form schema changes', () => {
    expect(
      hasTemplateContentChanged(before, {
        formSchema: [
          { id: 'f1', label: 'Exits?', type: 'checkbox', required: false }
        ]
      })
    ).toBe(true)
  })

  it('is true when questions are cleared', () => {
    expect(
      hasTemplateContentChanged(
        { ...before, questions: [{ id: 'q1', question: 'Q?' }] },
        { questions: null }
      )
    ).toBe(true)
  })

  it('is true when the category changes', () => {
    expect(hasTemplateContentChanged(before, { category: 'Fire Safety' })).toBe(
      true
    )
  })

  it('is true when a source document is replaced', () => {
    expect(
      hasTemplateContentChanged(before, {
        sourceDocFileName: 'Policy v2.docx'
      })
    ).toBe(true)
  })

  it('is true when risk assessment content changes', () => {
    expect(
      hasTemplateContentChanged(before, {
        riskAssessment: {
          processOrActivity: 'Paper waste baler',
          notices: [],
          hazards: []
        }
      })
    ).toBe(true)
  })

  it('ignores non-content fields such as review settings', () => {
    expect(
      hasTemplateContentChanged(before, {
        reviewPeriodMonths: 6
      } as Partial<typeof before>)
    ).toBe(false)
  })
})

const BASE: TemplateSnapshot = {
  title: 'Farmyard Safety Checklist',
  description: 'Annual review',
  formSchema: [
    { id: 'f1', label: 'Fire exits clear?', type: 'checkbox', required: false }
  ],
  questions: [
    {
      id: 'q1',
      question: 'What should you do in a fire?',
      options: ['Evacuate', 'Hide'],
      answer: 'Evacuate'
    }
  ]
}

describe('diffTemplateSnapshots', () => {
  it('marks everything unchanged for identical snapshots', () => {
    const diff = diffTemplateSnapshots(BASE, BASE)

    expect(diff.title.changed).toBe(false)
    expect(diff.description.changed).toBe(false)
    expect(diff.formFields).toEqual([
      {
        status: 'unchanged',
        id: 'f1',
        before: BASE.formSchema![0],
        after: BASE.formSchema![0]
      }
    ])
    expect(diff.questions).toEqual([
      {
        status: 'unchanged',
        id: 'q1',
        before: BASE.questions![0],
        after: BASE.questions![0]
      }
    ])
  })

  it('detects title and description changes', () => {
    const after: TemplateSnapshot = {
      ...BASE,
      title: 'Farmyard Safety Checklist v2',
      description: null
    }

    const diff = diffTemplateSnapshots(BASE, after)

    expect(diff.title).toEqual({
      before: 'Farmyard Safety Checklist',
      after: 'Farmyard Safety Checklist v2',
      changed: true
    })
    expect(diff.description).toEqual({
      before: 'Annual review',
      after: null,
      changed: true
    })
  })

  it('detects an added form field', () => {
    const after: TemplateSnapshot = {
      ...BASE,
      formSchema: [
        ...BASE.formSchema!,
        { id: 'f2', label: 'PPE worn?', type: 'checkbox', required: false }
      ]
    }

    const diff = diffTemplateSnapshots(BASE, after)

    expect(diff.formFields).toEqual([
      {
        status: 'unchanged',
        id: 'f1',
        before: BASE.formSchema![0],
        after: BASE.formSchema![0]
      },
      { status: 'added', id: 'f2', before: null, after: after.formSchema![1] }
    ])
  })

  it('detects a removed form field', () => {
    const diff = diffTemplateSnapshots(BASE, { ...BASE, formSchema: [] })

    expect(diff.formFields).toEqual([
      { status: 'removed', id: 'f1', before: BASE.formSchema![0], after: null }
    ])
  })

  it('detects a changed form field', () => {
    const after: TemplateSnapshot = {
      ...BASE,
      formSchema: [
        {
          id: 'f1',
          label: 'Fire exits clear?',
          type: 'checkbox',
          required: true
        }
      ]
    }

    const diff = diffTemplateSnapshots(BASE, after)

    expect(diff.formFields).toEqual([
      {
        status: 'changed',
        id: 'f1',
        before: BASE.formSchema![0],
        after: after.formSchema![0]
      }
    ])
  })

  it('detects added, removed, and changed questions', () => {
    const after: TemplateSnapshot = {
      ...BASE,
      questions: [
        { ...BASE.questions![0], answer: 'Hide' },
        {
          id: 'q2',
          question: 'Who is the fire warden?',
          options: ['Simon', 'Alan'],
          answer: 'Simon'
        }
      ]
    }

    const diff = diffTemplateSnapshots(BASE, after)

    expect(diff.questions).toEqual([
      {
        status: 'changed',
        id: 'q1',
        before: BASE.questions![0],
        after: after.questions![0]
      },
      { status: 'added', id: 'q2', before: null, after: after.questions![1] }
    ])
  })

  it('handles null formSchema/questions on either side', () => {
    const diff = diffTemplateSnapshots(
      { ...BASE, formSchema: null, questions: null },
      BASE
    )

    expect(diff.formFields).toEqual([
      { status: 'added', id: 'f1', before: null, after: BASE.formSchema![0] }
    ])
    expect(diff.questions).toEqual([
      { status: 'added', id: 'q1', before: null, after: BASE.questions![0] }
    ])
  })

  it('returns no hazard rows or header change for non-RA templates', () => {
    const diff = diffTemplateSnapshots(BASE, BASE)

    expect(diff.hazards).toEqual([])
    expect(diff.riskAssessmentHeader.changed).toBe(false)
  })

  describe('risk assessments', () => {
    const hazard = {
      id: 'h1',
      hazard: 'Fire',
      personsAtRisk: 'Anyone in the building',
      existingControls: 'Extinguishers next to machine',
      furtherActions: 'None'
    }
    const RA: TemplateSnapshot = {
      ...BASE,
      formSchema: null,
      sourceType: 'risk-assessment',
      riskAssessment: {
        reference: 'RA066',
        processOrActivity: 'Paper waste baler',
        notices: [],
        hazards: [hazard]
      }
    }

    it('diffs hazard rows by id', () => {
      const changed = { ...hazard, furtherActions: 'Weekly checks' }
      const added = { ...hazard, id: 'h2', hazard: 'Noise' }
      const after: TemplateSnapshot = {
        ...RA,
        riskAssessment: {
          ...RA.riskAssessment!,
          hazards: [changed, added]
        }
      }

      const diff = diffTemplateSnapshots(RA, after)

      expect(diff.hazards).toEqual([
        { status: 'changed', id: 'h1', before: hazard, after: changed },
        { status: 'added', id: 'h2', before: null, after: added }
      ])
      expect(diff.riskAssessmentHeader.changed).toBe(false)
    })

    it('treats a new rating as a changed hazard', () => {
      const rated = {
        ...hazard,
        initialRating: { likelihood: 3 as const, severity: 4 as const }
      }
      const diff = diffTemplateSnapshots(RA, {
        ...RA,
        riskAssessment: { ...RA.riskAssessment!, hazards: [rated] }
      })

      expect(diff.hazards[0].status).toBe('changed')
    })

    it('detects header changes such as location and notices', () => {
      const after: TemplateSnapshot = {
        ...RA,
        riskAssessment: {
          ...RA.riskAssessment!,
          location: 'Unit 4',
          notices: ['Trained persons only']
        }
      }

      const diff = diffTemplateSnapshots(RA, after)

      expect(diff.riskAssessmentHeader.changed).toBe(true)
      expect(diff.riskAssessmentHeader.after).toMatchObject({
        location: 'Unit 4',
        notices: ['Trained persons only']
      })
      expect(diff.riskAssessmentHeader.after).not.toHaveProperty('hazards')
    })

    it('handles a snapshot from before risk assessments existed', () => {
      const diff = diffTemplateSnapshots(BASE, RA)

      expect(diff.hazards).toEqual([
        { status: 'added', id: 'h1', before: null, after: hazard }
      ])
      expect(diff.riskAssessmentHeader).toMatchObject({
        before: null,
        changed: true
      })
    })
  })
})
