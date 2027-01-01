'use client'

import { ArrowLeft } from 'lucide-react'
import { useRouter } from 'next/navigation'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

interface PDFErrorViewProps {
  readonly error: string | null
  readonly backHref?: string
}

export function PDFErrorView({
  error,
  backHref = '/documents'
}: PDFErrorViewProps) {
  const router = useRouter()

  if (!error) return null

  return (
    <div className='container mx-auto py-4'>
      <Card className='p-6'>
        <div className='flex flex-col gap-4 items-center'>
          <p className='text-destructive'>{error}</p>
          <Button onClick={() => router.push(backHref)}>
            <ArrowLeft className='h-4 w-4 mr-2' />
            Back to Documents
          </Button>
        </div>
      </Card>
    </div>
  )
}
