'use client'

import { LifeBuoy } from 'lucide-react'
import { useRouter } from 'next/navigation'

import { useRBAC } from '@/components/providers/rbac-provider'
import { Button } from '@/components/ui/button'

// Always visible while an owner admin has a customer's company open, so it is
// never unclear whose data is on screen.
export function SupportBanner() {
  const { workspace, closeWorkspace } = useRBAC()
  const router = useRouter()

  if (!workspace) return null

  async function close(companyId: string) {
    await closeWorkspace()
    router.push(`/admin/companies/${companyId}`)
  }

  return (
    <div
      role='status'
      className='flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-warning/30 bg-warning/10 px-4 py-1.5 text-sm'
    >
      <LifeBuoy aria-hidden className='h-4 w-4 shrink-0 text-warning' />
      <span>
        Supporting <strong>{workspace.name}</strong>. Changes affect this
        customer and are logged under your name.
      </span>
      <Button
        variant='outline'
        size='sm'
        className='ml-auto'
        onClick={() => close(workspace.companyId)}
      >
        Close workspace
      </Button>
    </div>
  )
}
