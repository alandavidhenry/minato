'use client'

// Customer Admin: pick a library risk assessment to make the company's own
// copy, or open one of the company's copies to edit it (plan 1.5).
import { FilePlus2 } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/use-toast'
import type { DocumentTemplateData } from '@/lib/document-templates'

const API = '/api/customer/admin/risk-assessments'

interface RiskAssessmentLists {
  library: DocumentTemplateData[]
  copies: DocumentTemplateData[]
}

export default function CompanyRiskAssessmentsPage() {
  const router = useRouter()
  const [lists, setLists] = useState<RiskAssessmentLists | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copyingId, setCopyingId] = useState<string | null>(null)

  useEffect(() => {
    fetch(API)
      .then(async (res) => {
        if (!res.ok) throw new Error('Failed to load risk assessments')
        setLists(await res.json())
      })
      .catch(() => setError('Could not load risk assessments.'))
  }, [])

  async function copyLibraryRa(libraryId: string) {
    setCopyingId(libraryId)
    try {
      const res = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ libraryId })
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast({
          title: 'Could not make a copy',
          description: body.error ?? 'Please try again.',
          variant: 'destructive'
        })
        return
      }
      router.push(`/customer/admin/risk-assessments/${body.template.id}`)
    } finally {
      setCopyingId(null)
    }
  }

  return (
    <div className='space-y-8'>
      <PageHeader
        title='Risk assessments'
        description='Use a library risk assessment for your company, then rate its hazards and edit the text.'
      />

      {error && <p className='text-sm text-destructive'>{error}</p>}

      {lists && (
        <>
          <section className='space-y-3'>
            <h2 className='text-sm font-medium'>Your company&apos;s copies</h2>
            {lists.copies.length === 0 ? (
              <p className='text-sm text-muted-foreground'>
                No copies yet. Choose a library risk assessment below.
              </p>
            ) : (
              <ul className='divide-y divide-border rounded-lg border border-border bg-card'>
                {lists.copies.map((copy) => (
                  <li
                    key={copy.id}
                    className='flex items-center justify-between gap-4 p-4'
                  >
                    <div className='min-w-0'>
                      <p className='truncate font-medium'>{copy.title}</p>
                      <p className='text-xs text-muted-foreground'>
                        {copy.riskAssessment?.reference ?? 'No reference'} ·{' '}
                        {copy.riskAssessment?.hazards.length ?? 0} hazards
                      </p>
                    </div>
                    <Button asChild variant='outline' size='sm'>
                      <Link
                        href={`/customer/admin/risk-assessments/${copy.id}`}
                      >
                        Edit
                      </Link>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className='space-y-3'>
            <h2 className='text-sm font-medium'>Library</h2>
            {lists.library.length === 0 ? (
              <p className='text-sm text-muted-foreground'>
                No library risk assessments are available yet.
              </p>
            ) : (
              <ul className='divide-y divide-border rounded-lg border border-border bg-card'>
                {lists.library.map((item) => (
                  <li
                    key={item.id}
                    className='flex items-center justify-between gap-4 p-4'
                  >
                    <div className='min-w-0'>
                      <p className='truncate font-medium'>{item.title}</p>
                      <p className='text-xs text-muted-foreground'>
                        {item.riskAssessment?.reference ?? 'No reference'} ·{' '}
                        {item.riskAssessment?.hazards.length ?? 0} hazards
                      </p>
                    </div>
                    <Button
                      size='sm'
                      disabled={copyingId !== null}
                      onClick={() => copyLibraryRa(item.id)}
                    >
                      <FilePlus2 className='h-4 w-4' />
                      {copyingId === item.id
                        ? 'Copying…'
                        : 'Use for my company'}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  )
}
