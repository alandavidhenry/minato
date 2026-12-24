// src/app/admin/templates/page.tsx
'use client'

import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  CalendarClock,
  CheckCheck,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ThumbsUp,
  Trash2
} from 'lucide-react'
import { useEffect, useState } from 'react'

import { CreateTemplateDialog } from '@/components/admin/create-template-dialog'
import { EditTemplateDialog } from '@/components/admin/edit-template-dialog'
import { PublishVersionDialog } from '@/components/admin/publish-version-dialog'
import { ReviewSettingsDialog } from '@/components/admin/review-settings-dialog'
import { ViewTemplateDialog } from '@/components/admin/view-template-dialog'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { TableSkeleton } from '@/components/table-skeleton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DataTable } from '@/components/ui/data-table/data-table'
import type { dataTableFeatures } from '@/components/ui/data-table/table-features'
import { Input } from '@/components/ui/input'
import { Table, TableBody } from '@/components/ui/table'
import { toast } from '@/components/ui/use-toast'
import { getReviewStatus } from '@/lib/review-dates'
import type { ComprehensionQuestion } from '@/types/comprehension-question'
import {
  DOCUMENT_TEMPLATE_CATEGORIES,
  type DocumentTemplateSourceType,
  type DocumentTemplateUploadMode
} from '@/types/document-template'
import type { FormField } from '@/types/form-schema'
import type { RiskAssessmentContent } from '@/types/risk-assessment'

import type { ColumnDef } from '@tanstack/react-table'

// Tenant-library templates need one of these reviewers to approve a new template or version
const TEMPLATE_REVIEWERS_ENDPOINT = '/api/admin/template-reviewers'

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
  riskAssessment?: RiskAssessmentContent | null
  reviewDueAt: string | null
  reviewOwnerId: string | null
  reviewPeriodMonths: number
  lastReviewedAt: string | null
  approvalStatus: string
}

interface TemplateGroup {
  id: string
  label: string
  templates: Template[]
}

function groupTemplates(templates: Template[]): TemplateGroup[] {
  const groups: TemplateGroup[] = []
  for (const category of DOCUMENT_TEMPLATE_CATEGORIES) {
    const matching = templates.filter((t) => t.category === category)
    if (matching.length > 0) {
      groups.push({ id: category, label: category, templates: matching })
    }
  }
  return groups
}

export default function TemplatesPage() {
  const [templates, setTemplates] = useState<Template[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set())
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null)
  // Id of a template created in this session and not yet saved (v1, no assignments)
  const [newTemplateId, setNewTemplateId] = useState<string | null>(null)
  const [viewingTemplate, setViewingTemplate] = useState<Template | null>(null)
  const [publishingTemplate, setPublishingTemplate] = useState<Template | null>(
    null
  )
  const [isPublishing, setIsPublishing] = useState(false)
  const [reviewSettingsTemplate, setReviewSettingsTemplate] =
    useState<Template | null>(null)
  const [isSavingReview, setIsSavingReview] = useState(false)

  useEffect(() => {
    fetchTemplates()
  }, [])

  async function fetchTemplates() {
    setIsLoading(true)
    try {
      const response = await fetch('/api/admin/templates')
      if (!response.ok) throw new Error('Failed to fetch templates')
      const data = await response.json()
      setTemplates(data.templates)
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

  async function saveReviewSettings(values: {
    reviewOwnerId: string | null
    reviewDueAt: string
    reviewPeriodMonths: number
  }) {
    if (!reviewSettingsTemplate) return
    const { id } = reviewSettingsTemplate
    setIsSavingReview(true)
    try {
      const response = await fetch(`/api/admin/templates/${id}`, {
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
      const response = await fetch(`/api/admin/templates/${id}/review`, {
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

  async function approveTemplate(id: string, title: string) {
    try {
      const response = await fetch(`/api/admin/templates/${id}/approve`, {
        method: 'POST'
      })
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to approve')
      }
      toast({
        title: 'Approved',
        description: `"${title}" can now be published and assigned.`
      })
      fetchTemplates()
    } catch (error) {
      toast({
        title: 'Error',
        description:
          error instanceof Error ? error.message : 'Failed to approve',
        variant: 'destructive'
      })
    }
  }

  async function confirmPublishNewVersion(
    changeReason: string,
    reviewerIds: string[]
  ) {
    if (!publishingTemplate) return
    const { id, title } = publishingTemplate

    setIsPublishing(true)
    try {
      const response = await fetch(
        `/api/admin/templates/${id}/publish-version`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ changeReason, reviewerIds })
        }
      )

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to publish new version')
      }

      const data = await response.json()
      if (response.status === 202) {
        toast({
          title: 'Submitted for review',
          description: `"${title}" will be published once a reviewer approves it.`
        })
      } else {
        toast({
          title: 'New version published',
          description: `"${title}" is now v${data.newVersion}. ${data.assignmentsCreated} new assignment${data.assignmentsCreated === 1 ? '' : 's'} created.`
        })
      }
      setPublishingTemplate(null)
      fetchTemplates()
    } catch (error) {
      toast({
        title: 'Error',
        description:
          error instanceof Error
            ? error.message
            : 'Failed to publish new version',
        variant: 'destructive'
      })
    } finally {
      setIsPublishing(false)
    }
  }

  async function handleDelete(id: string, title: string) {
    if (!confirm(`Delete "${title}"? This cannot be undone.`)) return

    try {
      const response = await fetch(`/api/admin/templates/${id}`, {
        method: 'DELETE'
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to delete template')
      }

      toast({ title: 'Success', description: `"${title}" deleted.` })
      fetchTemplates()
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
    fetchTemplates()
    setShowCreateDialog(false)
    setEditingTemplate(template)
    setNewTemplateId(template.id)
    toast({ title: 'Success', description: 'Template created successfully.' })
  }

  function handleTemplateSaved() {
    fetchTemplates()
    setEditingTemplate(null)
    setNewTemplateId(null)
    toast({ title: 'Success', description: 'Template saved.' })
  }

  function toggleGroup(groupId: string) {
    setExpandedGroups((prev) => {
      const next = new Set(prev)
      if (next.has(groupId)) next.delete(groupId)
      else next.add(groupId)
      return next
    })
  }

  const query = searchQuery.toLowerCase().trim()
  const filteredTemplates = query
    ? templates.filter(
        (t) =>
          t.title.toLowerCase().includes(query) ||
          t.description?.toLowerCase().includes(query)
      )
    : templates

  const groups = groupTemplates(filteredTemplates)

  const templateColumns: ColumnDef<typeof dataTableFeatures, Template>[] = [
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
            {template.approvalStatus === 'pending-review' && (
              <Badge variant='outline' className='text-xs'>
                Pending review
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
        return (
          <div className='flex flex-col items-end gap-1 min-[520px]:flex-row min-[520px]:justify-end'>
            <Button
              variant='ghost'
              size='sm'
              onClick={() => setViewingTemplate(template)}
            >
              <Eye className='h-4 w-4' />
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
            {template.approvalStatus === 'pending-review' && (
              <Button
                variant='ghost'
                size='sm'
                title='Approve (selected reviewers only)'
                onClick={() => approveTemplate(template.id, template.title)}
              >
                <ThumbsUp className='h-4 w-4' />
              </Button>
            )}
            <Button
              variant='ghost'
              size='sm'
              title={
                template.approvalStatus === 'pending-review'
                  ? 'Awaiting review'
                  : 'Publish new version'
              }
              disabled={template.approvalStatus === 'pending-review'}
              onClick={() => setPublishingTemplate(template)}
            >
              <RefreshCw className='h-4 w-4' />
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

  function renderGroup(group: TemplateGroup) {
    const isExpanded = expandedGroups.has(group.id)
    const Icon = isExpanded ? ChevronDown : ChevronRight
    return (
      <div key={group.id} className='rounded-md border'>
        <button
          type='button'
          className='flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold hover:bg-muted/50 transition-colors rounded-md'
          onClick={() => toggleGroup(group.id)}
        >
          <Icon className='h-4 w-4 text-muted-foreground shrink-0' />
          <span>{group.label}</span>
          <span className='ml-auto font-normal text-muted-foreground'>
            {group.templates.length}{' '}
            {group.templates.length === 1 ? 'template' : 'templates'}
          </span>
        </button>
        {isExpanded && (
          <div className='border-t'>
            <DataTable
              columns={templateColumns}
              data={group.templates}
              getRowId={(template) => template.id}
              wrapperClassName=''
            />
          </div>
        )}
      </div>
    )
  }

  return (
    <div className='space-y-6'>
      <PageHeader
        title='Document Templates'
        description='Reusable health and safety documents, grouped by category.'
        actions={
          <>
            <Button variant='outline' asChild>
              <a href='/api/admin/manual' download>
                <BookOpen className='mr-2 h-4 w-4' />
                User Guide
              </a>
            </Button>
            <Button onClick={() => setShowCreateDialog(true)}>
              <Plus className='mr-2 h-4 w-4' />
              New Template
            </Button>
          </>
        }
      />

      <div className='flex items-center space-x-2'>
        <div className='relative flex-1'>
          <Search className='absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground' />
          <Input
            type='search'
            placeholder='Search templates...'
            className='pl-8'
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {isLoading ? (
        <div className='rounded-md border'>
          <Table>
            <TableBody>
              <TableSkeleton columns={3} />
            </TableBody>
          </Table>
        </div>
      ) : groups.length === 0 ? (
        <div className='rounded-md border'>
          <EmptyState
            title={
              templates.length === 0 ? 'No templates yet' : 'No templates found'
            }
            description={
              templates.length === 0
                ? 'Create your first document template.'
                : undefined
            }
          />
        </div>
      ) : (
        <div className='space-y-3'>{groups.map(renderGroup)}</div>
      )}

      <ViewTemplateDialog
        open={viewingTemplate !== null}
        onOpenChange={(open) => {
          if (!open) setViewingTemplate(null)
        }}
        template={viewingTemplate}
      />

      <CreateTemplateDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        onTemplateCreated={handleTemplateCreated}
        reviewersEndpoint={TEMPLATE_REVIEWERS_ENDPOINT}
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
        reviewersEndpoint={TEMPLATE_REVIEWERS_ENDPOINT}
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
        onSave={saveReviewSettings}
      />

      <PublishVersionDialog
        open={publishingTemplate !== null}
        onOpenChange={(open) => {
          if (!open) setPublishingTemplate(null)
        }}
        templateTitle={publishingTemplate?.title ?? ''}
        isSubmitting={isPublishing}
        reviewersEndpoint={TEMPLATE_REVIEWERS_ENDPOINT}
        onConfirm={confirmPublishNewVersion}
      />
    </div>
  )
}
