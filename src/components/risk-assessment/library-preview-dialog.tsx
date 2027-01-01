'use client'

import { useEffect, useState } from 'react'

import { RiskAssessmentView } from '@/components/risk-assessment/risk-assessment-view'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import type { RiskAssessmentContent } from '@/types/risk-assessment'

interface Preview {
  id: string
  title: string
  content: RiskAssessmentContent
}

export function LibraryPreviewDialog({
  id,
  onClose
}: {
  readonly id: string | null
  readonly onClose: () => void
}) {
  const [preview, setPreview] = useState<Preview | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!id) return
    const controller = new AbortController()
    setFailed(false)
    fetch(`/api/customer/admin/risk-assessments/library/${id}`, {
      signal: controller.signal
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('Not found')
        setPreview({ id, ...(await res.json()) })
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => controller.abort()
  }, [id])

  const shown = preview?.id === id ? preview : null

  return (
    <Dialog open={id !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className='max-h-[90vh] max-w-6xl overflow-y-auto'>
        <DialogHeader>
          <DialogTitle>Preview</DialogTitle>
        </DialogHeader>
        {shown ? (
          <div className='min-w-0'>
            <RiskAssessmentView title={shown.title} content={shown.content} />
          </div>
        ) : (
          <p className='text-sm text-muted-foreground' role='status'>
            {failed ? 'Could not load this risk assessment.' : 'Loading…'}
          </p>
        )}
      </DialogContent>
    </Dialog>
  )
}
