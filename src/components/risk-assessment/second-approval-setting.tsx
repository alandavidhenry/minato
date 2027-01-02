'use client'

// Lets a Customer Admin require a second person to approve each assessment
import { useEffect, useState } from 'react'

import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { toast } from '@/components/ui/use-toast'

const API = '/api/customer/admin/settings/second-approval'

export function SecondApprovalSetting() {
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetch(API)
      .then(async (res) => {
        if (res.ok) setEnabled((await res.json()).enabled)
      })
      .catch(() => undefined)
  }, [])

  async function change(next: boolean) {
    setSaving(true)
    try {
      const res = await fetch(API, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: next })
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error)
      setEnabled(next)
      toast({
        title: next ? 'Second approval is on' : 'Second approval is off'
      })
    } catch (error) {
      toast({
        title: 'Could not change the setting',
        description:
          (error instanceof Error && error.message) || 'Please try again.',
        variant: 'destructive'
      })
    } finally {
      setSaving(false)
    }
  }

  // Nothing to switch until the current value is known
  if (enabled === null) return null

  return (
    <div className='flex items-start justify-between gap-4 rounded-lg border border-border bg-card p-4'>
      <div className='space-y-1'>
        <Label htmlFor='second-approval'>Second approval</Label>
        <p id='second-approval-help' className='text-sm text-muted-foreground'>
          A different person must approve each risk assessment before workers
          can sign it. Leave this off if only one person does them.
        </p>
      </div>
      <Switch
        id='second-approval'
        aria-describedby='second-approval-help'
        checked={enabled}
        disabled={saving}
        onCheckedChange={change}
      />
    </div>
  )
}
