import Link from 'next/link'

import { Button } from '@/components/ui/button'

import { aiBlockedReason, type AiAllowance } from './ai-draft-request'

export function AiDraftButton({
  allowance
}: {
  readonly allowance: AiAllowance | null
}) {
  const reason = aiBlockedReason(allowance)

  if (!reason) {
    return (
      <Button asChild>
        <Link href='/customer/admin/risk-assessments/new'>Draft with AI</Link>
      </Button>
    )
  }

  return (
    <div className='flex max-w-56 flex-col items-start gap-1'>
      <Button disabled aria-describedby='ai-draft-blocked'>
        Draft with AI
      </Button>
      <p id='ai-draft-blocked' className='text-xs text-muted-foreground'>
        {reason}
      </p>
    </div>
  )
}
