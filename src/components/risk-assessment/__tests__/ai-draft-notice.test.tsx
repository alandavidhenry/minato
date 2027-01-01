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

  it('leaves out the list when there are no sources', () => {
    const html = renderToStaticMarkup(
      <AiDraftNotice aiDraft={{ createdAt: '', sources: [] }} />
    )

    expect(html).not.toContain('Based on')
  })
})
