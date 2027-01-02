'use client'

// The company's risk assessments, and the library to start new ones from
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import { PageHeader } from '@/components/page-header'
import { useRBAC } from '@/components/providers/rbac-provider'
import { AiDraftButton } from '@/components/risk-assessment/ai-draft-button'
import { useAiAllowance } from '@/components/risk-assessment/ai-use-allowance'
import { LibrarySection } from '@/components/risk-assessment/library-section'
import { NewBlankDialog } from '@/components/risk-assessment/new-blank-dialog'
import { SecondApprovalSetting } from '@/components/risk-assessment/second-approval-setting'
import { StatusBadge } from '@/components/risk-assessment/status-badge'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/use-toast'
import type { CompanyRiskAssessmentSummary } from '@/lib/company-risk-assessments'

const API = '/api/customer/admin/risk-assessments'

export default function CompanyRiskAssessmentsPage() {
  const router = useRouter()
  const { isCompanyAdmin } = useRBAC()
  const [copies, setCopies] = useState<CompanyRiskAssessmentSummary[] | null>(
    null
  )
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const { allowance } = useAiAllowance()

  useEffect(() => {
    fetch(API)
      .then(async (res) => {
        if (!res.ok) throw new Error('Failed to load risk assessments')
        setCopies((await res.json()).copies)
      })
      .catch(() => setError('Could not load your risk assessments.'))
  }, [])

  async function create(body: { libraryId: string } | { title: string }) {
    setBusyId('libraryId' in body ? body.libraryId : 'blank')
    try {
      const res = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })
      const result = await res.json()
      if (!res.ok) throw new Error(result.error)
      router.push(`/customer/admin/risk-assessments/${result.id}`)
    } catch (err) {
      toast({
        title: 'Could not create the risk assessment',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'destructive'
      })
      setBusyId(null)
    }
  }

  return (
    <div className='space-y-8'>
      <PageHeader
        title='Risk assessments'
        description='Start from the library or a blank page.'
        actions={
          <>
            <AiDraftButton allowance={allowance} />
            <NewBlankDialog
              busy={busyId !== null}
              onCreate={(title) => create({ title })}
            />
          </>
        }
      />

      <section className='space-y-3' aria-labelledby='ra-own'>
        <h2 id='ra-own' className='text-sm font-medium'>
          Your risk assessments
        </h2>
        {error && <p className='text-sm text-destructive'>{error}</p>}
        {!copies && !error && (
          <p className='text-sm text-muted-foreground'>Loading…</p>
        )}
        {copies?.length === 0 && (
          <p className='text-sm text-muted-foreground'>
            None yet. Choose one from the library below.
          </p>
        )}
        {copies && copies.length > 0 && (
          <ul className='divide-y divide-border rounded-lg border border-border bg-card'>
            {copies.map((copy) => (
              <li
                key={copy.id}
                className='flex flex-wrap items-center justify-between gap-3 p-4'
              >
                <div className='min-w-0 space-y-1'>
                  <div className='flex flex-wrap items-center gap-2 font-medium'>
                    {copy.title}
                    <StatusBadge
                      status={copy.status}
                      awaitingApproval={copy.awaitingApproval}
                    />
                  </div>
                  <p className='text-xs text-muted-foreground'>
                    Version {copy.version}
                    {copy.assessedByName &&
                      ` · Assessed by ${copy.assessedByName}`}
                    {copy.reviewDueAt &&
                      ` · Review ${new Date(copy.reviewDueAt).toLocaleDateString('en-GB')}`}
                  </p>
                </div>
                <Button asChild variant='outline' size='sm'>
                  <Link
                    href={`/customer/admin/risk-assessments/${copy.id}`}
                    aria-label={`Open ${copy.title}`}
                  >
                    Open
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {isCompanyAdmin && <SecondApprovalSetting />}

      <LibrarySection
        busyId={busyId}
        onUse={(libraryId) => create({ libraryId })}
      />
    </div>
  )
}
