'use client'

import {
  CalendarClock,
  CheckCheck,
  Pencil,
  Plus,
  Send,
  Trash2,
  Users
} from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'

import { CreateTemplateDialog } from '@/components/admin/create-template-dialog'
import { EditTemplateDialog } from '@/components/admin/edit-template-dialog'
import { ReviewSettingsDialog } from '@/components/admin/review-settings-dialog'
import { AssignCompanyTemplateDialog } from '@/components/customer/assign-company-template-dialog'
import { CompanyReviewPeriodDialog } from '@/components/customer/company-review-period-dialog'
import { PageHeader } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DataTable } from '@/components/ui/data-table/data-table'
import type { dataTableFeatures } from '@/components/ui/data-table/table-features'
import { toast } from '@/components/ui/use-toast'
import { getReviewStatus } from '@/lib/review-dates'
import type { ComprehensionQuestion } from '@/types/comprehension-question'
import type {
  DocumentTemplateSourceType,
  DocumentTemplateUploadMode
} from '@/types/document-template'
import type { FormField } from '@/types/form-schema'
import { UserRole } from '@/types/rbac'

import type { ColumnDef } from '@tanstack/react-table'

interface Template {
  id: string
  title: string
  description: string | null
  formSchema: FormField[] | null
  questions: ComprehensionQuestion[] | null
  blobPath: string | null
  version: number
  createdAt: string
  category: string
  sourceType: DocumentTemplateSourceType
  uploadMode: DocumentTemplateUploadMode | null
  sourceDocFileName: string | null
  reviewDueAt: string | null
  reviewOwnerId: string | null
  reviewPeriodMonths: number
  lastReviewedAt: string | null
}

const API_BASE = '/api/customer/admin/templates'
const REVIEW_OWNER_ROLES = [UserRole.CUSTOMER_ADMIN]

export default function CompanyTemplatesPage() {
  const [templates, setTemplates] = useState<Template[]>([])
  const [assignedTemplateIds, setAssignedTemplateIds] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null)
  // Id of a template created in this session and not yet saved (v1, no assignments)
  const [newTemplateId, setNewTemplateId] = useState<string | null>(null)
  const [assigningTemplate, setAssigningTemplate] = useState<Template | null>(
    null
  )
  const [reviewSettingsTemplate, setReviewSettingsTemplate] =
    useState<Template | null>(null)
  const [isSavingReview, setIsSavingReview] = useState(false)
  const [showReviewDefault, setShowReviewDefault] = useState(false)

  useEffect(() => {
    fetchData()
  }, [])

  async function fetchData() {
    setIsLoading(true)
    try {
      const [templatesRes, assignmentsRes] = await Promise.all([
        fetch(API_BASE),
        fetch('/api/customer/admin/assignments')
      ])
      if (!templatesRes.ok) throw new Error('Failed to fetch templates')
      if (!assignmentsRes.ok) throw new Error('Failed to fetch assignments')
      const [templatesData, assignmentsData] = await Promise.all([
        templatesRes.json(),
        assignmentsRes.json()
      ])
      // Risk assessments have their own pages
      setTemplates(
        templatesData.templates.filter(
          (t: Template) => t.sourceType !== 'risk-assessment'
        )
      )
      setAssignedTemplateIds(
        assignmentsData.assignments.map(
          (a: { templateId: string }) => a.templateId
        )
      )
    } catch {
      toast({
        title: 'Error',
        description: 'Failed to load templates.',
        variant: 'destructive'
      })
    } finally {
      setIsLoading(false)
    }
  }

  async function handleDelete(id: string, title: string) {
    if (!confirm(`Delete "${title}"? This cannot be undone.`)) return

    try {
      const response = await fetch(`${API_BASE}/${id}`, { method: 'DELETE' })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to delete template')
      }

      toast({ title: 'Success', description: `"${title}" deleted.` })
      fetchData()
    } catch (error) {
      toast({
        title: 'Error',
        description:
          error instanceof Error ? error.message : 'Failed to delete template',
        variant: 'destructive'
      })
    }
  }

  function handleTemplateCreated(template: Template) {
    fetchData()
    setShowCreateDialog(false)
    setEditingTemplate(template)
    setNewTemplateId(template.id)
    toast({ title: 'Success', description: 'Template created successfully.' })
  }

  function handleTemplateSaved() {
    fetchData()
    setEditingTemplate(null)
    setNewTemplateId(null)
    toast({ title: 'Success', description: 'Template saved.' })
  }

  async function saveReviewSettings(values: {
    reviewOwnerId: string | null
    reviewDueAt: string
    reviewPeriodMonths: number
  }) {
    if (!reviewSettingsTemplate) return
    const { id } = reviewSettingsTemplate
    setIsSavingReview(true)
    try {
      const response = await fetch(`${API_BASE}/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values)
      })
      if (!response.ok) throw new Error('Failed to save review settings')
      setTemplates((prev) =>
        prev.map((t) => (t.id === id ? { ...t, ...values } : t))
      )
      setReviewSettingsTemplate(null)
      toast({ title: 'Review settings saved' })
    } catch {
      toast({
        title: 'Error',
        description: 'Failed to save review settings.',
        variant: 'destructive'
      })
    } finally {
      setIsSavingReview(false)
    }
  }

  async function markReviewed(id: string, title: string) {
    try {
      const response = await fetch(`${API_BASE}/${id}/review`, {
        method: 'POST'
      })
      if (!response.ok) throw new Error('Failed to record review')
      const { template } = await response.json()
      setTemplates((prev) =>
        prev.map((t) =>
          t.id === id
            ? {
                ...t,
                reviewDueAt: template.reviewDueAt,
                lastReviewedAt: template.lastReviewedAt
              }
            : t
        )
      )
      toast({
        title: 'Marked as reviewed',
        description: `"${title}" — no changes; next review date set.`
      })
    } catch {
      toast({
        title: 'Error',
        description: 'Failed to record the review.',
        variant: 'destructive'
      })
    }
  }

  function handleAssigned() {
    fetchData()
    setAssigningTemplate(null)
    toast({ title: 'Assigned', description: 'Template assigned successfully.' })
  }

  const columns: ColumnDef<typeof dataTableFeatures, Template>[] = [
    {
      accessorKey: 'title',
      header: 'Title',
      cell: ({ row }) => {
        const template = row.original
        return (
          <div className='flex items-center gap-2 font-medium'>
            {template.title}
            {template.sourceType === 'upload' && (
              <Badge variant='outline' className='text-xs'>
                Uploaded
              </Badge>
            )}
            {template.version > 1 && (
              <Badge variant='secondary' className='text-xs'>
                v{template.version}
              </Badge>
            )}
            {assignedTemplateIds.includes(template.id) && (
              <Badge variant='outline' className='text-xs'>
                Assigned
              </Badge>
            )}
          </div>
        )
      }
    },
    {
      accessorKey: 'description',
      header: 'Description',
      cell: ({ row }) => (
        <span className='text-muted-foreground'>
          {row.original.description ?? '—'}
        </span>
      )
    },
    {
      id: 'review',
      header: 'Review due',
      accessorFn: (t) => t.reviewDueAt ?? '',
      cell: ({ row }) => {
        const { reviewDueAt } = row.original
        if (!reviewDueAt)
          return <span className='text-muted-foreground'>—</span>
        const status = getReviewStatus(reviewDueAt)
        return (
          <div className='flex items-center gap-2 whitespace-nowrap'>
            {new Date(reviewDueAt).toLocaleDateString('en-GB')}
            {status === 'overdue' && (
              <Badge variant='destructive' className='text-xs'>
                Overdue
              </Badge>
            )}
            {status === 'due-soon' && (
              <Badge variant='secondary' className='text-xs'>
                Due soon
              </Badge>
            )}
          </div>
        )
      }
    },
    {
      id: 'actions',
      header: 'Actions',
      enableSorting: false,
      meta: { align: 'right' },
      cell: ({ row }) => {
        const template = row.original
        const isAssigned = assignedTemplateIds.includes(template.id)
        return (
          <div className='flex flex-col items-end gap-1 min-[520px]:flex-row min-[520px]:justify-end'>
            <Button
              variant='ghost'
              size='sm'
              title={isAssigned ? 'Already assigned' : 'Assign to employees'}
              disabled={isAssigned}
              onClick={() => setAssigningTemplate(template)}
            >
              <Send className='h-4 w-4' />
            </Button>
            <Button
              variant='ghost'
              size='sm'
              title='Review settings'
              onClick={() => setReviewSettingsTemplate(template)}
            >
              <CalendarClock className='h-4 w-4' />
            </Button>
            <Button
              variant='ghost'
              size='sm'
              title='Reviewed — no changes'
              onClick={() => markReviewed(template.id, template.title)}
            >
              <CheckCheck className='h-4 w-4' />
            </Button>
            <Button
              variant='ghost'
              size='sm'
              onClick={() => setEditingTemplate(template)}
            >
              <Pencil className='h-4 w-4' />
            </Button>
            <Button
              variant='ghost'
              size='sm'
              onClick={() => handleDelete(template.id, template.title)}
            >
              <Trash2 className='h-4 w-4' />
            </Button>
          </div>
        )
      }
    }
  ]

  return (
    <div className='space-y-6'>
      <PageHeader
        title='Company Templates'
        description='Create and assign forms specific to your company — visible only to your employees.'
        actions={
          <>
            <Button variant='outline' asChild>
              <Link href='/customer/admin/completions'>
                <Users className='mr-2 h-4 w-4' />
                Team Compliance
              </Link>
            </Button>
            <Button
              variant='outline'
              onClick={() => setShowReviewDefault(true)}
            >
              <CalendarClock className='mr-2 h-4 w-4' />
              Review period
            </Button>
            <Button onClick={() => setShowCreateDialog(true)}>
              <Plus className='mr-2 h-4 w-4' />
              New Template
            </Button>
          </>
        }
      />

      <DataTable
        columns={columns}
        data={templates}
        isLoading={isLoading}
        emptyTitle='No company templates yet'
        emptyDescription='Create your first internal form.'
      />

      <CreateTemplateDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        onTemplateCreated={handleTemplateCreated}
        apiBasePath={API_BASE}
      />

      <EditTemplateDialog
        open={editingTemplate !== null}
        onOpenChange={(open) => {
          if (!open) {
            setEditingTemplate(null)
            setNewTemplateId(null)
          }
        }}
        template={editingTemplate}
        onTemplateSaved={handleTemplateSaved}
        apiBasePath={API_BASE}
        isNewTemplate={
          editingTemplate !== null && editingTemplate.id === newTemplateId
        }
      />

      <ReviewSettingsDialog
        open={reviewSettingsTemplate !== null}
        onOpenChange={(open) => {
          if (!open) setReviewSettingsTemplate(null)
        }}
        templateTitle={reviewSettingsTemplate?.title ?? ''}
        reviewOwnerId={reviewSettingsTemplate?.reviewOwnerId ?? null}
        reviewDueAt={reviewSettingsTemplate?.reviewDueAt ?? null}
        reviewPeriodMonths={reviewSettingsTemplate?.reviewPeriodMonths ?? 12}
        lastReviewedAt={reviewSettingsTemplate?.lastReviewedAt ?? null}
        isSubmitting={isSavingReview}
        usersEndpoint='/api/customer/admin/users'
        ownerRoles={REVIEW_OWNER_ROLES}
        noOwnerLabel='No owner (no reminders)'
        noOwnerHint='With no owner, nobody is emailed a reminder.'
        onSave={saveReviewSettings}
      />

      <CompanyReviewPeriodDialog
        open={showReviewDefault}
        onOpenChange={setShowReviewDefault}
      />

      <AssignCompanyTemplateDialog
        open={assigningTemplate !== null}
        onOpenChange={(open) => {
          if (!open) setAssigningTemplate(null)
        }}
        template={assigningTemplate}
        onAssigned={handleAssigned}
      />
    </div>
  )
}
