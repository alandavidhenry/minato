import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { ApprovalView } from '@/app/customer/admin/risk-assessments/[id]/approval-view'

import { StatusBadge } from '../status-badge'

const TEXT = {
  title: 'Ladders',
  content: { processOrActivity: 'Using ladders', notices: [], hazards: [] },
  questions: null
}
const SUBMISSION = {
  submittedById: 'u1',
  submittedByName: 'Sam Lee',
  submittedAt: '2027-01-14T08:00:00.000Z',
  changeReason: 'New ladder type'
}
const show = (isOwn: boolean, canApprove: boolean) =>
  renderToStaticMarkup(
    <ApprovalView
      text={TEXT}
      submission={SUBMISSION}
      isOwn={isOwn}
      canApprove={canApprove}
      onApprove={async () => {}}
      onSendBack={async () => {}}
    />
  )

describe('ApprovalView', () => {
  it('lets a second person approve or send back', () => {
    const html = show(false, true)
    expect(html).toContain('Sam Lee sent this for approval on 14/01/2027')
    expect(html).toContain('New ladder type')
    expect(html).toContain('>Approve</button>')
    expect(html).toContain('>Send back</button>')
  })

  it('never offers approval to the sender', () => {
    const html = show(true, true)
    expect(html).not.toContain('>Approve</button>')
    expect(html).toContain('Take back to edit')
  })

  it('only shows the text to other people', () => {
    const html = show(false, false)
    expect(html).not.toContain('<button')
    expect(html).toContain('Using ladders')
  })
})

describe('StatusBadge', () => {
  it('shows waiting over the underlying status', () => {
    expect(
      renderToStaticMarkup(<StatusBadge status='draft' awaitingApproval />)
    ).toContain('Waiting for approval')
  })
})
