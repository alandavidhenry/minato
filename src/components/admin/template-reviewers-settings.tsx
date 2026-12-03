'use client'

import { Loader2, ShieldCheck } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { toast } from '@/components/ui/use-toast'

interface ReviewerCandidate {
  id: string
  displayName: string
  email: string | null
  canReviewTemplates: boolean
}

// Settings → Template Reviewers: which staff admins can be picked as reviewers
// when a tenant-library template is created or gets a new version.
export function TemplateReviewersSettings() {
  const [candidates, setCandidates] = useState<ReviewerCandidate[]>([])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)

  const fetchCandidates = useCallback(async () => {
    setIsLoading(true)
    try {
      const response = await fetch('/api/admin/settings/template-reviewers')
      if (!response.ok) throw new Error('Failed to load reviewers')
      const data = (await response.json()) as {
        candidates: ReviewerCandidate[]
      }
      setCandidates(data.candidates)
      setSelected(
        new Set(
          data.candidates.filter((c) => c.canReviewTemplates).map((c) => c.id)
        )
      )
    } catch (error) {
      toast({
        title: 'Error',
        description:
          error instanceof Error ? error.message : 'Failed to load reviewers',
        variant: 'destructive'
      })
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchCandidates()
  }, [fetchCandidates])

  function toggle(userId: string, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (checked) next.add(userId)
      else next.delete(userId)
      return next
    })
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setIsSaving(true)
    try {
      const response = await fetch('/api/admin/settings/template-reviewers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reviewerIds: [...selected] })
      })
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to save')
      }
      toast({
        title: 'Success',
        description: 'Template reviewers saved.'
      })
    } catch (error) {
      toast({
        title: 'Error',
        description:
          error instanceof Error ? error.message : 'Failed to save reviewers',
        variant: 'destructive'
      })
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Card>
      <form onSubmit={handleSave}>
        <CardHeader>
          <CardTitle className='flex items-center gap-2'>
            <ShieldCheck className='h-5 w-5' />
            Template Reviewers
          </CardTitle>
          <CardDescription>
            Staff admins who can be selected to review a new tenant-library
            template or a new version of one. Any one selected reviewer can
            approve it, and the template cannot be assigned until they do.
          </CardDescription>
        </CardHeader>

        <CardContent className='space-y-3'>
          {isLoading ? (
            <p className='text-sm text-muted-foreground'>Loading…</p>
          ) : candidates.length === 0 ? (
            <p className='text-sm text-muted-foreground'>
              There are no staff admins to choose from.
            </p>
          ) : (
            candidates.map((candidate) => (
              <div key={candidate.id} className='flex items-center gap-3'>
                <Checkbox
                  id={`reviewer-${candidate.id}`}
                  checked={selected.has(candidate.id)}
                  disabled={isSaving}
                  onCheckedChange={(checked) =>
                    toggle(candidate.id, checked === true)
                  }
                />
                <Label
                  htmlFor={`reviewer-${candidate.id}`}
                  className='cursor-pointer font-normal'
                >
                  {candidate.displayName}
                  {candidate.email && (
                    <span className='text-muted-foreground'>
                      {' '}
                      ({candidate.email})
                    </span>
                  )}
                </Label>
              </div>
            ))
          )}
        </CardContent>

        <CardFooter>
          <Button type='submit' disabled={isLoading || isSaving}>
            {isSaving && <Loader2 className='mr-2 h-4 w-4 animate-spin' />}
            Save reviewers
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}
