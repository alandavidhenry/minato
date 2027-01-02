import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { DraftBrief } from '@/lib/risk-assessment-brief'

import { AiDraftButton } from '../ai-draft-button'
import { AiDraftFields } from '../ai-draft-form'
import { requestAiDraft, type AiAllowance } from '../ai-draft-request'

const BRIEF: DraftBrief = {
  activity: 'Unloading a lorry',
  location: '',
  peopleAtRisk: '',
  equipment: '',
  knownHazards: ''
}

const ALLOWANCE: AiAllowance = { available: true, used: 3, limit: 10 }

function render(
  props: Partial<Parameters<typeof AiDraftFields>[0]> = {}
): string {
  return renderToStaticMarkup(
    <AiDraftFields
      brief={BRIEF}
      error={null}
      submitting={false}
      allowance={ALLOWANCE}
      onChange={() => {}}
      onSubmit={() => {}}
      {...props}
    />
  )
}

function respond(status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(Response.json(body, { status }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => vi.unstubAllGlobals())

describe('AiDraftFields', () => {
  it('requires the activity and shows what is left this month', () => {
    const html = render()

    expect(html).toContain('What is the activity? (required)')
    expect(html).toMatch(/<textarea[^>]*id="ai-brief-activity"[^>]*required/)
    expect(html).toContain('Do not enter names or health details.')
    expect(html).toContain('7 of 10 drafts left this month')
  })

  it('counts characters only near the limit', () => {
    expect(render()).not.toContain('characters')
    expect(
      render({ brief: { ...BRIEF, location: 'a'.repeat(170) } })
    ).toContain('170 of 200 characters')
  })

  it('cannot be submitted once the limit is reached', () => {
    const html = render({ allowance: { ...ALLOWANCE, used: 10 } })

    expect(html).toContain('You have used all 10 AI drafts this month.')
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled/)
  })

  it('keeps the typed text beside an error', () => {
    const html = render({ error: 'The draft could not be made.' })

    expect(html).toContain('role="alert"')
    expect(html).toContain('Unloading a lorry</textarea>')
  })

  it('disables the form and says so while drafting', () => {
    const html = render({ submitting: true })

    expect(html).toMatch(/<fieldset disabled/)
    expect(html).toContain('This can take up to four minutes.')
  })
})

describe('requestAiDraft', () => {
  it('does not send a blank activity', async () => {
    const fetchMock = respond(201, { id: 'ra_1' })

    const result = await requestAiDraft({ ...BRIEF, activity: '  ' })

    expect(result).toEqual({
      ok: false,
      error: 'Describe the activity to assess.'
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('returns the new draft to go to', async () => {
    respond(201, { id: 'ra_1' })

    expect(await requestAiDraft(BRIEF)).toEqual({ ok: true, id: 'ra_1' })
  })

  it('returns the reason the server gives', async () => {
    respond(429, { error: 'No drafts left' })

    expect(await requestAiDraft(BRIEF)).toEqual({
      ok: false,
      error: 'No drafts left'
    })
  })

  it('reports a lost connection', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))

    expect(await requestAiDraft(BRIEF)).toEqual({
      ok: false,
      error: 'Check your connection and try again.'
    })
  })
})

describe('AiDraftButton', () => {
  it('links to the new page when drafting can be used', () => {
    expect(
      renderToStaticMarkup(<AiDraftButton allowance={ALLOWANCE} />)
    ).toContain('href="/customer/admin/risk-assessments/new"')
  })

  it('is disabled with a reason when not set up', () => {
    const html = renderToStaticMarkup(
      <AiDraftButton allowance={{ ...ALLOWANCE, available: false }} />
    )

    expect(html).toContain('aria-describedby="ai-draft-blocked"')
    expect(html).toContain('Drafting with AI is not set up yet.')
    expect(html).not.toContain('href=')
  })
})
