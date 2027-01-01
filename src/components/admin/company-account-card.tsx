'use client'

import { LifeBuoy } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { useRBAC } from '@/components/providers/rbac-provider'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/use-toast'
import type { CompanyPlan, CompanyStatus } from '@/lib/customer-companies'

interface CompanyAccountCardProps {
  readonly companyId: string
  readonly companyName: string
  readonly status: CompanyStatus
  readonly plan: CompanyPlan
  readonly onChanged: () => void
}

// Owner admin controls for one customer's account: plan, access and support.
export function CompanyAccountCard({
  companyId,
  companyName,
  status,
  plan,
  onChanged
}: CompanyAccountCardProps) {
  const { openWorkspace } = useRBAC()
  const router = useRouter()
  const [isBusy, setIsBusy] = useState(false)
  const suspended = status === 'suspended'

  async function open() {
    setIsBusy(true)
    const opened = await openWorkspace(companyId)
    if (opened) {
      router.push('/customer/admin/risk-assessments')
      return
    }
    setIsBusy(false)
    toast({ title: 'Could not open the workspace', variant: 'destructive' })
  }

  async function update(changes: {
    status?: CompanyStatus
    plan?: CompanyPlan
  }) {
    setIsBusy(true)
    try {
      const res = await fetch(`/api/admin/companies/${companyId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(changes)
      })
      if (!res.ok) throw new Error()
      onChanged()
    } catch {
      toast({ title: 'Could not update the company', variant: 'destructive' })
    } finally {
      setIsBusy(false)
    }
  }

  function toggleSuspended() {
    if (
      !suspended &&
      !confirm(
        `Suspend ${companyName}? Everyone there is signed out and cannot sign in or use the kiosk until you reactivate it. Nothing is deleted.`
      )
    ) {
      return
    }
    void update({ status: suspended ? 'active' : 'suspended' })
  }

  return (
    <section
      aria-label='Account'
      className='flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-4'
    >
      <Badge variant={suspended ? 'destructive' : 'secondary'}>
        {suspended ? 'Suspended' : 'Active'}
      </Badge>
      <Badge variant='outline'>
        {plan === 'full' ? 'Full plan' : 'Trial plan'}
      </Badge>
      <div className='ml-auto flex flex-wrap gap-2'>
        <Button
          variant='outline'
          size='sm'
          disabled={isBusy}
          onClick={() => update({ plan: plan === 'full' ? 'trial' : 'full' })}
        >
          {plan === 'full' ? 'Move to trial' : 'Move to full plan'}
        </Button>
        <Button
          variant='outline'
          size='sm'
          disabled={isBusy}
          onClick={toggleSuspended}
        >
          {suspended ? 'Reactivate' : 'Suspend'}
        </Button>
        <Button size='sm' disabled={isBusy} onClick={open}>
          <LifeBuoy className='h-4 w-4' />
          Open workspace
        </Button>
      </div>
    </section>
  )
}
