'use client'

import { useState } from 'react'

import { AssignCompanyTemplateDialog } from '@/components/customer/assign-company-template-dialog'
import { PageHeader } from '@/components/page-header'
import { useBreadcrumbLabel } from '@/components/providers/breadcrumb-provider'
import { useRBAC } from '@/components/providers/rbac-provider'
import {
  AiDraftNotice,
  type AiDraftDetails
} from '@/components/risk-assessment/ai-draft-notice'
import { CompleteDialog } from '@/components/risk-assessment/complete-dialog'
import { ComprehensionQuestionsEditor } from '@/components/risk-assessment/comprehension-questions-editor'
import { RiskAssessmentEditor } from '@/components/risk-assessment/risk-assessment-editor'
import { StatusBadge } from '@/components/risk-assessment/status-badge'
import { useRiskAssessmentDraft } from '@/components/risk-assessment/use-risk-assessment-draft'
import { useUnsavedWarning } from '@/components/risk-assessment/use-unsaved-warning'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/use-toast'
import type { CompanyRiskAssessment } from '@/lib/company-risk-assessments'
import type { ComprehensionQuestion } from '@/types/comprehension-question'
import type { RiskCompletionIssue } from '@/types/risk-assessment'

import { ApprovalView } from './approval-view'
import { CompletedView } from './completed-view'

function failed(title: string, description = 'Please try again.') {
  toast({ title, description, variant: 'destructive' })
}

export function RiskAssessmentWorkspace({
  ra,
  aiDraft,
  reload
}: {
  readonly ra: CompanyRiskAssessment
  readonly aiDraft: AiDraftDetails | null
  readonly reload: () => Promise<void>
}) {
  const { can, user, isAdmin } = useRBAC()
  const canApprove = can('ra:approve')
  // Anyone who edits may send it, because someone else decides. Owner admins
  // are not the company's own people, so they can do neither.
  const canFinish = ra.needsApproval ? !isAdmin : canApprove
  const finishLabel = ra.needsApproval ? 'Send for approval' : 'Complete'
  const api = `/api/customer/admin/risk-assessments/${ra.id}`
  const draft = useRiskAssessmentDraft(ra)

  const [status, setStatus] = useState(ra.status)
  const [editing, setEditing] = useState(ra.status !== 'completed')
  const [conflict, setConflict] = useState(false)
  const [completing, setCompleting] = useState(false)
  const [assigning, setAssigning] = useState(false)
  const [suggesting, setSuggesting] = useState(false)

  useUnsavedWarning(draft.isDirty)

  const title = editing ? draft.title : (ra.completed?.title ?? draft.title)
  useBreadcrumbLabel(`/customer/admin/risk-assessments/${ra.id}`, title)

  async function save(): Promise<string | null> {
    const result = await draft.save()
    if (!result.ok) {
      if (result.conflict) setConflict(true)
      return null
    }
    setConflict(false)
    if (status === 'completed') setStatus('changed')
    return result.updatedAt
  }

  async function post(path: string, body?: unknown) {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body)
    })
    return { res, body: await res.json().catch(() => ({})) }
  }

  async function complete(
    changeReason: string
  ): Promise<RiskCompletionIssue[] | void> {
    const updatedAt = draft.isDirty ? await save() : draft.updatedAt
    if (!updatedAt) {
      setCompleting(false)
      return
    }
    try {
      const { res, body } = await post(
        `${api}/${ra.needsApproval ? 'submit' : 'complete'}`,
        {
          updatedAt,
          changeReason: changeReason || undefined
        }
      )
      if (res.status === 422) return body.issues
      setCompleting(false)
      if (res.status === 409) return setConflict(true)
      if (!res.ok) return failed('Could not finish', body.error)
      toast({
        title: ra.needsApproval
          ? 'Sent for approval'
          : 'Risk assessment completed'
      })
      await reload()
    } catch {
      failed('Could not finish', 'Check your connection and try again.')
    }
  }

  async function discard() {
    const warning = draft.isDirty ? ' Your unsaved edits will be lost too.' : ''
    if (
      !confirm(`Discard the changes since version ${ra.version}?${warning}`)
    ) {
      return
    }
    try {
      const { res, body } = await post(`${api}/discard`, {
        updatedAt: draft.updatedAt
      })
      if (res.status === 409) return setConflict(true)
      if (!res.ok) return failed('Could not discard', body.error)
      await reload()
    } catch {
      failed('Could not discard', 'Check your connection and try again.')
    }
  }

  async function decide(path: string, done: string, comment?: string) {
    try {
      const { res, body } = await post(`${api}/${path}`, {
        updatedAt: ra.updatedAt,
        comment
      })
      if (!res.ok) failed('Could not do that', body.error)
      else toast({ title: done })
      // Someone else may have decided first: show where it stands now
      if (res.ok || res.status === 409) await reload()
    } catch {
      failed('Could not do that', 'Check your connection and try again.')
    }
  }

  async function markReviewed() {
    try {
      const { res, body } = await post(
        `/api/customer/admin/templates/${ra.id}/review`
      )
      if (!res.ok) return failed('Could not record the review', body.error)
      toast({ title: 'Marked as reviewed' })
      await reload()
    } catch {
      failed('Could not record the review')
    }
  }

  async function suggestQuestions() {
    setSuggesting(true)
    try {
      const { res, body } = await post(`${api}/generate-questions`)
      if (!res.ok) return failed('Could not suggest questions', body.error)
      const suggested: ComprehensionQuestion[] = body.questions
      draft.setQuestions((current) => [
        ...current,
        ...suggested.map((q) => ({ ...q, id: crypto.randomUUID() }))
      ])
      toast({
        title: 'Questions added',
        description: 'Check them, then save.'
      })
    } catch {
      failed('Could not suggest questions')
    } finally {
      setSuggesting(false)
    }
  }

  function reloadAfterConflict() {
    if (draft.isDirty && !confirm('Reload and lose your unsaved changes?')) {
      return
    }
    reload().catch(() => failed('Could not reload'))
  }

  return (
    <div className='space-y-6'>
      <PageHeader
        title={title}
        backHref='/customer/admin/risk-assessments'
        backLabel='Risk assessments'
      />

      <div className='flex flex-wrap items-center gap-2 text-sm text-muted-foreground'>
        <StatusBadge
          status={status}
          awaitingApproval={ra.submission !== null}
        />
        <span>Version {ra.version}</span>
        {ra.completed?.content.assessment && (
          <span>
            Assessed by {ra.completed.content.assessment.assessedByName}
            {ra.completed.content.assessment.approvedByName &&
              `, approved by ${ra.completed.content.assessment.approvedByName}`}
          </span>
        )}
        {ra.reviewDueAt && (
          <span>
            Review due {new Date(ra.reviewDueAt).toLocaleDateString('en-GB')}
          </span>
        )}
      </div>

      {conflict && (
        <div
          role='alert'
          className='flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive p-3 text-sm'
        >
          <p>
            Someone else changed this risk assessment. Your text is still here:
            copy anything you need, then reload.
          </p>
          <Button variant='outline' size='sm' onClick={reloadAfterConflict}>
            Reload
          </Button>
        </div>
      )}

      {ra.sentBack && (
        <div className='space-y-1 rounded-md border border-warning/30 bg-warning/15 p-3 text-sm'>
          <p className='font-medium'>
            Sent back by {ra.sentBack.returnedByName}
          </p>
          <p className='whitespace-pre-line'>{ra.sentBack.comment}</p>
        </div>
      )}

      {status === 'changed' && (
        <div className='flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-muted p-3 text-sm'>
          <p>
            Workers still sign version {ra.version} until these changes are
            completed.
          </p>
          {!ra.submission && (
            <Button variant='outline' size='sm' onClick={discard}>
              Discard changes
            </Button>
          )}
        </div>
      )}

      {aiDraft && status === 'draft' && <AiDraftNotice aiDraft={aiDraft} />}

      {ra.submission ? (
        <ApprovalView
          text={ra.latest}
          submission={ra.submission}
          isOwn={ra.submission.submittedById === user?.id}
          canApprove={canApprove && !isAdmin}
          onApprove={() => decide('approve', 'Risk assessment approved')}
          onSendBack={(comment) =>
            decide(
              'send-back',
              comment ? 'Sent back' : 'You can edit it again',
              comment
            )
          }
        />
      ) : !editing && ra.completed ? (
        <CompletedView
          text={ra.completed}
          reviewDueAt={ra.reviewDueAt}
          pdfHref={`${api}/pdf`}
          canApprove={canApprove}
          onEdit={() => setEditing(true)}
          onAssign={() => setAssigning(true)}
          onReviewed={markReviewed}
        />
      ) : (
        <RiskAssessmentEditor
          title={draft.title}
          content={draft.content}
          onTitleChange={draft.setTitle}
          onContentChange={draft.setContent}
          isDirty={draft.isDirty}
          saving={draft.saving}
          onSave={save}
          barActions={
            <>
              {status === 'completed' && !draft.isDirty && (
                <Button variant='ghost' onClick={() => setEditing(false)}>
                  Back to read view
                </Button>
              )}
              {canFinish && (status !== 'completed' || draft.isDirty) && (
                <Button
                  variant='outline'
                  disabled={draft.saving}
                  onClick={() => setCompleting(true)}
                >
                  {finishLabel}
                </Button>
              )}
            </>
          }
        >
          <section className='space-y-2 rounded-lg border border-border bg-card p-4'>
            <ComprehensionQuestionsEditor
              questions={draft.questions}
              onChange={draft.setQuestions}
              onGenerate={suggestQuestions}
              generating={suggesting}
              generateLabel='Suggest questions'
              generateDisabled={draft.textDirty}
              disabled={draft.saving}
            />
            {draft.textDirty && (
              <p className='text-xs text-muted-foreground'>
                Save first to suggest questions from your latest text.
              </p>
            )}
          </section>
        </RiskAssessmentEditor>
      )}

      <CompleteDialog
        open={completing}
        onOpenChange={setCompleting}
        content={draft.content}
        assessorName={user?.name ?? 'you'}
        isNewVersion={status !== 'draft'}
        needsApproval={ra.needsApproval}
        onConfirm={complete}
      />

      <AssignCompanyTemplateDialog
        open={assigning}
        onOpenChange={setAssigning}
        template={{ id: ra.id, title }}
        onAssigned={() => {
          setAssigning(false)
          toast({ title: 'Risk assessment assigned' })
        }}
      />
    </div>
  )
}
