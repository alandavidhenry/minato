import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { RiskAssessmentContent } from '@/types/risk-assessment'

import { describeIssue } from '../completion-issues'
import { RiskAssessmentEditor } from '../risk-assessment-editor'
import { useRiskAssessmentDraft } from '../use-risk-assessment-draft'

const CONTENT: RiskAssessmentContent = {
  reference: 'RA762',
  processOrActivity: 'Work Experience',
  notices: ['Any queries go to Line Management'],
  notes: '',
  companyName: 'Tasty Foods Ltd',
  location: null,
  reviewPeriodMonths: 12,
  hazards: [
    {
      id: 'h1',
      hazard: 'Moving vehicles',
      personsAtRisk: 'Young person',
      existingControls: 'Keep a clear distance.',
      furtherActions: '',
      initialRating: { likelihood: 4, severity: 3 },
      residualRating: null
    }
  ]
}

function Harness() {
  const draft = useRiskAssessmentDraft({
    id: 'copy_1',
    updatedAt: '2026-01-01T00:00:00.000Z',
    latest: { title: 'Work Experience', content: CONTENT, questions: null }
  })
  return (
    <RiskAssessmentEditor
      title={draft.title}
      content={draft.content}
      onTitleChange={draft.setTitle}
      onContentChange={draft.setContent}
      isDirty={draft.isDirty}
      saving={draft.saving}
      onSave={draft.save}
    />
  )
}

function render() {
  return renderToStaticMarkup(<Harness />)
}

describe('RiskAssessmentEditor', () => {
  it('shows the header fields as editable inputs', () => {
    const html = render()

    for (const label of [
      'Company name',
      'Division',
      'Location',
      'Activity / task',
      'Reference Number',
      'Maximum review period (months)',
      'Notes'
    ]) {
      expect(html).toContain(label)
    }
  })

  it('shows each hazard with its text and both rating pickers', () => {
    const html = render()

    expect(html).toContain('Moving vehicles')
    expect(html).toContain('Those at risk')
    expect(html).toContain('Initial rating')
    expect(html).toContain('Residual rating')
    expect(html).toContain('Total risk 12 · Tolerable')
  })

  it('offers the 1–5 scale in both pickers with the matrix labels', () => {
    const html = render()

    expect(html).toContain('4 · Likely')
    expect(html).toContain('3 · Significant')
  })

  it('starts with no unsaved changes, so Save is disabled', () => {
    const html = render()

    expect(html).toContain('All changes saved')
    expect(html).toMatch(/<button[^>]*disabled[^>]*>[\s\S]*?Save/)
  })
})

describe('describeIssue', () => {
  it('links each problem to its field by hazard number', () => {
    expect(
      describeIssue(
        { code: 'unrated-hazard', hazardId: 'h1', rating: 'residual' },
        CONTENT
      )
    ).toEqual({
      label: 'Hazard 1: add the residual rating',
      targetId: 'hazard-h1-residualRating-likelihood'
    })
    const { targetId } = describeIssue({ code: 'missing-location' }, CONTENT)
    expect(render()).toContain(`id="${targetId}"`)
  })
})
