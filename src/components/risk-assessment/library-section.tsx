'use client'

// Search the shared library, preview an assessment and use it
import { useEffect, useState } from 'react'

import { LibraryPreviewDialog } from '@/components/risk-assessment/library-preview-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { LibraryPage } from '@/lib/risk-assessment-library'

const API = '/api/customer/admin/risk-assessments/library'

export function LibrarySection({
  onUse,
  busyId
}: {
  readonly onUse: (libraryId: string) => void
  /** The assessment being copied, or any non-null value while busy */
  readonly busyId: string | null
}) {
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState({ q: '', page: 1 })
  const [result, setResult] = useState<LibraryPage | null>(null)
  const [failed, setFailed] = useState(false)
  const [previewId, setPreviewId] = useState<string | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      const q = query.trim()
      setSearch((current) => (current.q === q ? current : { q, page: 1 }))
    }, 300)
    return () => clearTimeout(timer)
  }, [query])

  // Aborting stops an older, slower search replacing a newer one
  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams({
      q: search.q,
      page: String(search.page)
    })
    fetch(`${API}?${params}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error('Search failed')
        const body = await res.json()
        if (controller.signal.aborted) return
        setResult(body)
        setFailed(false)
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => controller.abort()
  }, [search])

  const pages = result
    ? Math.max(1, Math.ceil(result.total / result.pageSize))
    : 1

  function goTo(page: number) {
    setSearch((current) => ({ ...current, page }))
  }

  return (
    <section className='space-y-3' aria-labelledby='ra-library'>
      <h2 id='ra-library' className='text-sm font-medium'>
        Library
      </h2>
      <div className='max-w-md space-y-1'>
        <Label htmlFor='ra-search' className='sr-only'>
          Search the library
        </Label>
        <Input
          id='ra-search'
          type='search'
          maxLength={200}
          placeholder='Search the library'
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <p className='text-sm text-muted-foreground' role='status'>
        {failed
          ? 'Could not search the library.'
          : result
            ? `${result.total} risk assessment${result.total === 1 ? '' : 's'}`
            : 'Loading…'}
      </p>
      {result && result.items.length > 0 && (
        <ul className='divide-y divide-border rounded-lg border border-border bg-card'>
          {result.items.map((item) => (
            <li
              key={item.id}
              className='flex flex-wrap items-center justify-between gap-3 p-4'
            >
              <div className='min-w-0'>
                <p className='font-medium'>{item.title}</p>
                <p className='text-xs text-muted-foreground'>
                  {item.reference ?? 'No reference'} · {item.hazardCount}{' '}
                  hazards
                </p>
              </div>
              <div className='flex flex-wrap gap-2'>
                <Button
                  variant='outline'
                  size='sm'
                  aria-label={`Preview ${item.title}`}
                  onClick={() => setPreviewId(item.id)}
                >
                  Preview
                </Button>
                <Button
                  size='sm'
                  aria-label={`Use ${item.title} for my company`}
                  disabled={busyId !== null}
                  onClick={() => onUse(item.id)}
                >
                  {busyId === item.id ? 'Copying…' : 'Use for my company'}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {result && pages > 1 && (
        <nav
          aria-label='Library pages'
          className='flex items-center justify-between gap-3'
        >
          <Button
            variant='outline'
            size='sm'
            disabled={search.page <= 1}
            onClick={() => goTo(search.page - 1)}
          >
            Previous
          </Button>
          <span className='text-sm text-muted-foreground'>
            Page {search.page} of {pages}
          </span>
          <Button
            variant='outline'
            size='sm'
            disabled={search.page >= pages}
            onClick={() => goTo(search.page + 1)}
          >
            Next
          </Button>
        </nav>
      )}
      <LibraryPreviewDialog id={previewId} onClose={() => setPreviewId(null)} />
    </section>
  )
}
