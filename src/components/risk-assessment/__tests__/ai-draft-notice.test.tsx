import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { AiDraftNotice } from '../ai-draft-notice'

describe('AiDraftNotice', () => {
  it('asks for a check and lists what the draft is based on', () => {
    const html = renderToStaticMarkup(
      <AiDraftNotice
        aiDraft={{
          createdAt: '2026-01-01T00:00:00.000Z',
          sources: [
            { title: 'Forklift use', reference: 'RA12' },
            { title: 'Loading bay', reference: null }
          ]
        }}
      />
    )

    expect(html).toContain('Drafted by AI.')
    expect(html).toContain('Based on')
    expect(html).toContain('Forklift use (RA12)')
    expect(html).toContain('<li>Loading bay</li>')
  })

  it('shows what the second AI added and doubted', () => {
    const html = renderToStaticMarkup(
      <AiDraftNotice
        aiDraft={{
          createdAt: '',
          sources: [],
          review: {
            addedHazards: ['Gas leak from LPG cylinders'],
            concerns: [
              { hazard: 'Falls', problem: 'Name the edge protection.' },
              { hazard: null, problem: 'The lorry driver is not covered.' }
            ]
          }
        }}
      />
    )

    expect(html).toContain('<li>Gas leak from LPG cylinders</li>')
    expect(html).toContain('<li>Falls: Name the edge protection.</li>')
    expect(html).toContain('<li>The lorry driver is not covered.</li>')
  })

  it('says when nothing was found, and when the check failed', () => {
    const show = (
      review: { addedHazards: string[]; concerns: [] } | null | undefined
    ) =>
      renderToStaticMarkup(
        <AiDraftNotice aiDraft={{ createdAt: '', sources: [], review }} />
      )

    expect(show({ addedHazards: [], concerns: [] })).toContain(
      'found nothing to add'
    )
    expect(show(null)).toContain('could not check this draft')
    // Made before drafts were checked
    expect(show(undefined)).not.toContain('second AI')
  })

  it('leaves out the list when there are no sources', () => {
    const html = renderToStaticMarkup(
      <AiDraftNotice aiDraft={{ createdAt: '', sources: [] }} />
    )

    expect(html).not.toContain('Based on')
  })
})
