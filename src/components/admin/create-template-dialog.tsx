'use client'

import { Loader2, Upload } from 'lucide-react'
import { useRef, useState } from 'react'

import { ReviewPeriodSelect } from '@/components/review-period-select'
import { TemplateReviewerSelect } from '@/components/template-reviewer-select'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { toast } from '@/components/ui/use-toast'
import type { ComprehensionQuestion } from '@/types/comprehension-question'
import {
  DOCUMENT_TEMPLATE_CATEGORIES,
  type DocumentTemplateCategory,
  type DocumentTemplateSourceType,
  type DocumentTemplateUploadMode
} from '@/types/document-template'
import type { FormField } from '@/types/form-schema'

// Template as returned by the create endpoint (JSON, so dates are strings).
// Matches the Template shape the list pages pass to EditTemplateDialog.
export interface CreatedTemplate {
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
  approvalStatus: string
}

interface CreateTemplateDialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly onTemplateCreated: (template: CreatedTemplate) => void
  readonly apiBasePath?: string
  // Set for tenant-library templates: one or more reviewers must approve before assignment
  readonly reviewersEndpoint?: string
}

interface UploadedDocument {
  blobPath: string
  originalBlobPath: string | null
  fileName: string
}

export function CreateTemplateDialog({
  open,
  onOpenChange,
  onTemplateCreated,
  apiBasePath = '/api/admin/templates',
  reviewersEndpoint
}: CreateTemplateDialogProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'General' as DocumentTemplateCategory
  })
  const [reviewerIds, setReviewerIds] = useState<string[]>([])
  const [reviewPeriodMonths, setReviewPeriodMonths] = useState<number | null>(
    null
  )
  const [sourceType, setSourceType] =
    useState<DocumentTemplateSourceType>('form')
  const [uploadMode, setUploadMode] =
    useState<DocumentTemplateUploadMode>('read-only')
  const [uploadedDocument, setUploadedDocument] =
    useState<UploadedDocument | null>(null)
  const [isUploadingFile, setIsUploadingFile] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  function handleChange(field: 'title' | 'description', value: string) {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  function handleCategoryChange(value: DocumentTemplateCategory) {
    setFormData((prev) => ({ ...prev, category: value }))
  }

  function resetState() {
    setFormData({ title: '', description: '', category: 'General' })
    setReviewPeriodMonths(null)
    setReviewerIds([])
    setSourceType('form')
    setUploadMode('read-only')
    setUploadedDocument(null)
  }

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setIsUploadingFile(true)
    try {
      const body = new FormData()
      body.append('file', file)
      const response = await fetch(`${apiBasePath}/upload-document`, {
        method: 'POST',
        body
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to upload document')
      }

      setUploadedDocument(await response.json())
    } catch (error) {
      toast({
        title: 'Error',
        description:
          error instanceof Error ? error.message : 'Failed to upload document',
        variant: 'destructive'
      })
    } finally {
      setIsUploadingFile(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    if (!formData.title.trim()) {
      toast({
        title: 'Validation Error',
        description: 'Template title is required',
        variant: 'destructive'
      })
      return
    }

    if (reviewersEndpoint && reviewerIds.length === 0) {
      toast({
        title: 'Validation Error',
        description: 'Select at least one reviewer',
        variant: 'destructive'
      })
      return
    }

    if (sourceType === 'upload' && !uploadedDocument) {
      toast({
        title: 'Validation Error',
        description: 'Please upload a Word or PDF document',
        variant: 'destructive'
      })
      return
    }

    setIsLoading(true)

    try {
      const response = await fetch(apiBasePath, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: formData.title.trim(),
          description: formData.description.trim() || undefined,
          category: formData.category,
          ...(reviewPeriodMonths !== null && { reviewPeriodMonths }),
          ...(reviewersEndpoint && { reviewerIds }),
          sourceType,
          ...(sourceType === 'upload' &&
            uploadedDocument && {
              uploadMode,
              sourceDocBlobPath: uploadedDocument.blobPath,
              sourceDocOriginalBlobPath: uploadedDocument.originalBlobPath,
              sourceDocFileName: uploadedDocument.fileName
            })
        })
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to create template')
      }

      const { template } = (await response.json()) as {
        template: CreatedTemplate
      }
      onTemplateCreated(template)
      resetState()
    } catch (error) {
      toast({
        title: 'Error',
        description:
          error instanceof Error ? error.message : 'Failed to create template',
        variant: 'destructive'
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-[425px]'>
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Create Document Template</DialogTitle>
            <DialogDescription>
              Add a reusable H&amp;S document template to the library.
            </DialogDescription>
          </DialogHeader>

          <div className='grid gap-4 py-4'>
            <div className='grid gap-2'>
              <Label htmlFor='title'>Title</Label>
              <Input
                id='title'
                value={formData.title}
                onChange={(e) => handleChange('title', e.target.value)}
                placeholder='Farmyard Safety Checklist'
                disabled={isLoading}
              />
            </div>

            <div className='grid gap-2'>
              <Label htmlFor='description'>
                Description{' '}
                <span className='text-muted-foreground'>(optional)</span>
              </Label>
              <Input
                id='description'
                value={formData.description}
                onChange={(e) => handleChange('description', e.target.value)}
                placeholder='Brief description of the document'
                disabled={isLoading}
              />
            </div>

            <div className='grid gap-2'>
              <Label htmlFor='category'>Category</Label>
              <Select
                value={formData.category}
                onValueChange={(value) =>
                  handleCategoryChange(value as DocumentTemplateCategory)
                }
              >
                <SelectTrigger id='category' disabled={isLoading}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DOCUMENT_TEMPLATE_CATEGORIES.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <ReviewPeriodSelect
              id='review-period'
              value={reviewPeriodMonths}
              onChange={setReviewPeriodMonths}
              disabled={isLoading}
              labelTooltip='The review period is valid unless a significant change has occurred.'
            />

            {reviewersEndpoint && (
              <div className='grid gap-2'>
                <Label htmlFor='template-reviewers'>Reviewers</Label>
                <TemplateReviewerSelect
                  id='template-reviewers'
                  endpoint={reviewersEndpoint}
                  value={reviewerIds}
                  onChange={setReviewerIds}
                  disabled={isLoading}
                />
                <p className='text-xs text-muted-foreground'>
                  Any one selected reviewer can approve it before it can be
                  assigned.
                </p>
              </div>
            )}

            <Separator />

            <div className='grid gap-2'>
              <Label>Document type</Label>
              <RadioGroup
                value={sourceType}
                onValueChange={(value) =>
                  setSourceType(value as DocumentTemplateSourceType)
                }
              >
                <div className='flex items-center gap-2'>
                  <RadioGroupItem value='form' id='source-form' />
                  <Label
                    htmlFor='source-form'
                    className='cursor-pointer font-normal'
                  >
                    Build a form online
                  </Label>
                </div>
                <div className='flex items-center gap-2'>
                  <RadioGroupItem value='upload' id='source-upload' />
                  <Label
                    htmlFor='source-upload'
                    className='cursor-pointer font-normal'
                  >
                    Upload a Word or PDF document
                  </Label>
                </div>
              </RadioGroup>
            </div>

            {sourceType === 'upload' && (
              <>
                <div className='grid gap-2'>
                  <Label>How staff complete it</Label>
                  <RadioGroup
                    value={uploadMode}
                    onValueChange={(value) =>
                      setUploadMode(value as DocumentTemplateUploadMode)
                    }
                  >
                    <div className='flex items-center gap-2'>
                      <RadioGroupItem value='read-only' id='mode-read-only' />
                      <Label
                        htmlFor='mode-read-only'
                        className='cursor-pointer font-normal'
                      >
                        Read-only — staff read and sign
                      </Label>
                    </div>
                    <div className='flex items-center gap-2'>
                      <RadioGroupItem
                        value='fill-and-return'
                        id='mode-fill-and-return'
                      />
                      <Label
                        htmlFor='mode-fill-and-return'
                        className='cursor-pointer font-normal'
                      >
                        Fill in and return — staff download, complete, and
                        upload it back
                      </Label>
                    </div>
                  </RadioGroup>
                </div>

                <div className='grid gap-2'>
                  <Label>Document</Label>
                  <input
                    ref={fileInputRef}
                    type='file'
                    accept='.doc,.docx,.pdf,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document'
                    className='hidden'
                    onChange={handleFileSelected}
                    disabled={isUploadingFile || isLoading}
                  />
                  <Button
                    type='button'
                    variant='outline'
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingFile || isLoading}
                  >
                    {isUploadingFile ? (
                      <>
                        <Loader2 className='mr-2 h-4 w-4 animate-spin' />
                        Uploading &amp; converting...
                      </>
                    ) : (
                      <>
                        <Upload className='mr-2 h-4 w-4' />
                        {uploadedDocument ? 'Replace file' : 'Choose file'}
                      </>
                    )}
                  </Button>
                  {uploadedDocument && (
                    <p className='text-sm text-muted-foreground'>
                      {uploadedDocument.fileName}
                    </p>
                  )}
                </div>
              </>
            )}
          </div>

          <DialogFooter>
            <Button type='submit' disabled={isLoading || isUploadingFile}>
              {isLoading ? (
                <>
                  <Loader2 className='mr-2 h-4 w-4 animate-spin' />
                  Creating...
                </>
              ) : (
                'Create Template'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
