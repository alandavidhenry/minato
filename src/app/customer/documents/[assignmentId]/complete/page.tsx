// src/app/customer/documents/[assignmentId]/complete/page.tsx
'use client'

import { Loader2, Paperclip, X } from 'lucide-react'
import dynamic from 'next/dynamic'
import { useParams, useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'

import { FormFieldRenderer } from '@/components/form-field-renderer'
import { PageHeader } from '@/components/page-header'
import { useBreadcrumbLabel } from '@/components/providers/breadcrumb-provider'
import { RiskAssessmentView } from '@/components/risk-assessment/risk-assessment-view'
import { SignaturePad } from '@/components/signature-pad'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PasswordInput } from '@/components/ui/password-input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Separator } from '@/components/ui/separator'
import { toast } from '@/components/ui/use-toast'
import { useSession } from '@/lib/auth-client'
import { isFieldVisible } from '@/lib/form-schema-utils'
import type { ComprehensionQuestionForClient } from '@/types/comprehension-question'
import type {
  DocumentTemplateSourceType,
  DocumentTemplateUploadMode
} from '@/types/document-template'
import type {
  FormField,
  FormSchema,
  UploadedFileValue
} from '@/types/form-schema'
import type { RiskAssessmentContent } from '@/types/risk-assessment'

interface SubmissionUpload {
  blobPath: string
  originalBlobPath: string | null
  fileName: string
}

const PDFRenderer = dynamic(
  () =>
    import('@/app/documents/view/[...name]/components/PDFRenderer').then(
      (m) => m.PDFRenderer
    ),
  { ssr: false }
)

interface AssignmentTemplate {
  id: string
  title: string
  description: string | null
  formSchema: FormSchema | null
  questions: ComprehensionQuestionForClient[] | null
  sourceType: DocumentTemplateSourceType
  uploadMode: DocumentTemplateUploadMode | null
  sourceDocFileName: string | null
  reviewDueAt: string | null
  riskAssessment?: RiskAssessmentContent | null
}

interface Assignment {
  id: string
  template: AssignmentTemplate
}

export default function CompleteDocumentPage() {
  const params = useParams()
  const router = useRouter()
  const assignmentId = params.assignmentId as string

  const [assignment, setAssignment] = useState<Assignment | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formValues, setFormValues] = useState<Record<string, unknown>>({})
  const [answerValues, setAnswerValues] = useState<Record<string, string>>({})
  const [failedQuestionIds, setFailedQuestionIds] = useState<string[]>([])
  const { data: session } = useSession()
  const accountName = session?.user?.name ?? ''

  const [declarationName, setDeclarationName] = useState('')
  const [declarationError, setDeclarationError] = useState<string | null>(null)
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null)
  const [signatureError, setSignatureError] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [passwordError, setPasswordError] = useState<string | null>(null)

  const [templateVersion, setTemplateVersion] = useState<number>()
  const [hasRead, setHasRead] = useState(false)
  const [updatedMessage, setUpdatedMessage] = useState<string | null>(null)
  // Remounts the signature pad after the document changes
  const [readCount, setReadCount] = useState(0)

  const [pdfData, setPdfData] = useState<Uint8Array | null>(null)
  const [isPdfLoading, setIsPdfLoading] = useState(false)

  const [submission, setSubmission] = useState<SubmissionUpload | null>(null)
  const [isUploadingSubmission, setIsUploadingSubmission] = useState(false)
  const submissionInputRef = useRef<HTMLInputElement>(null)

  useBreadcrumbLabel(
    `/customer/documents/${assignmentId}`,
    assignment?.template.title
  )

  const loadDocument = useCallback(async () => {
    setIsPdfLoading(true)
    try {
      const dlRes = await fetch(
        `/api/customer/assignments/${assignmentId}/document`
      )
      if (!dlRes.ok) {
        const err = await dlRes.json()
        throw new Error(err.error ?? 'Failed to get document link')
      }
      const { url } = await dlRes.json()

      const proxyRes = await fetch(
        `/api/documents/proxy?url=${encodeURIComponent(url)}`
      )
      if (!proxyRes.ok) throw new Error('Failed to load document')

      const buffer = await proxyRes.arrayBuffer()
      setPdfData(new Uint8Array(buffer))
    } catch (err) {
      toast({
        title: 'Error',
        description:
          err instanceof Error ? err.message : 'Failed to load document',
        variant: 'destructive'
      })
    } finally {
      setIsPdfLoading(false)
    }
  }, [assignmentId])

  const fetchAssignment = useCallback(async () => {
    try {
      const res = await fetch(`/api/customer/assignments/${assignmentId}`)
      if (!res.ok) throw new Error('Assignment not found')
      const data = await res.json()
      setAssignment(data.assignment)
      setTemplateVersion(data.templateVersion)
      if (data.assignment.template.sourceType === 'upload') {
        loadDocument()
      }
    } catch {
      toast({
        title: 'Error',
        description: 'Could not load this document.',
        variant: 'destructive'
      })
      router.push('/customer/documents')
    } finally {
      setIsLoading(false)
    }
  }, [assignmentId, router, loadDocument])

  useEffect(() => {
    fetchAssignment()
  }, [fetchAssignment])

  async function reloadUpdatedDocument(message: string) {
    setHasRead(false)
    setAnswerValues({})
    setFailedQuestionIds([])
    setSignatureDataUrl(null)
    setSubmission(null)
    setReadCount((count) => count + 1)
    setUpdatedMessage(message)
    await fetchAssignment()
    window.scrollTo({ top: 0 })
  }

  function setValue(fieldId: string, value: unknown) {
    setFormValues((prev) => ({ ...prev, [fieldId]: value }))
  }

  async function uploadFieldFile(
    fieldId: string,
    file: File
  ): Promise<UploadedFileValue> {
    const body = new FormData()
    body.append('file', file)
    body.append('fieldId', fieldId)

    const res = await fetch(
      `/api/customer/assignments/${assignmentId}/upload-file`,
      { method: 'POST', body }
    )
    if (!res.ok) {
      const error = await res.json().catch(() => ({}))
      throw new Error(error.error || 'Failed to upload file')
    }
    return res.json()
  }

  async function handleSubmissionFileSelected(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0]
    if (!file) return
    setIsUploadingSubmission(true)
    try {
      const body = new FormData()
      body.append('file', file)
      const res = await fetch(
        `/api/customer/assignments/${assignmentId}/upload-submission`,
        { method: 'POST', body }
      )
      if (!res.ok) {
        const error = await res.json().catch(() => ({}))
        throw new Error(error.error || 'Failed to upload file')
      }
      setSubmission(await res.json())
    } catch (error) {
      toast({
        title: 'Upload failed',
        description:
          error instanceof Error
            ? error.message
            : `Could not upload ${file.name}. Please try again.`,
        variant: 'destructive'
      })
    } finally {
      setIsUploadingSubmission(false)
      if (submissionInputRef.current) submissionInputRef.current.value = ''
    }
  }

  function setAnswer(questionId: string, value: string) {
    setAnswerValues((prev) => ({ ...prev, [questionId]: value }))
    setFailedQuestionIds((prev) => prev.filter((id) => id !== questionId))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    if (!declarationName.trim()) {
      setDeclarationError(
        'Please enter your full name to confirm this declaration.'
      )
      return
    }

    if (!signatureDataUrl) {
      setSignatureError(true)
      toast({
        title: 'Signature required',
        description: 'Please sign in the box before submitting.',
        variant: 'destructive'
      })
      return
    }

    if (assignment?.template.uploadMode === 'fill-and-return' && !submission) {
      toast({
        title: 'Document required',
        description:
          'Please upload your completed copy of the document before signing.',
        variant: 'destructive'
      })
      return
    }

    if (!currentPassword) {
      setPasswordError('Please confirm your password to sign this document.')
      return
    }

    setIsSubmitting(true)

    try {
      // Only submit values for fields that are currently visible
      const visibleFormData = Object.fromEntries(
        fields
          .filter((f) => isFieldVisible(f, formValues))
          .map((f) => [f.id, formValues[f.id]])
      )

      const comprehensionQuestions = assignment?.template.questions ?? []
      const answers = comprehensionQuestions.map((q) => ({
        id: q.id,
        answer: answerValues[q.id] ?? ''
      }))

      const res = await fetch(
        `/api/customer/assignments/${assignmentId}/complete`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            formData: visibleFormData,
            answers,
            declarationName: declarationName.trim(),
            signatureDataUrl,
            currentPassword,
            templateVersion,
            ...(submission && { submission })
          })
        }
      )

      if (!res.ok) {
        const errorBody = await res.json()
        if (errorBody.versionError) {
          await reloadUpdatedDocument(errorBody.error)
          return
        }
        if (errorBody.failedQuestionIds) {
          setFailedQuestionIds(errorBody.failedQuestionIds)
          toast({
            title: 'Incorrect answers',
            description:
              'Please review your answers to the comprehension questions and try again.',
            variant: 'destructive'
          })
          return
        }
        if (errorBody.nameError) {
          setDeclarationError(
            'The name you entered does not match your account name. Please enter your name exactly as it appears in your account.'
          )
          return
        }
        if (errorBody.passwordError) {
          setPasswordError(errorBody.error || 'Incorrect password.')
          setCurrentPassword('')
          return
        }
        throw new Error(errorBody.error || 'Failed to submit')
      }

      toast({ title: 'Submitted', description: 'Document marked as complete.' })
      router.push('/customer/documents')
    } catch (error) {
      toast({
        title: 'Error',
        description:
          error instanceof Error ? error.message : 'Failed to submit',
        variant: 'destructive'
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return (
      <div className='flex items-center justify-center h-64'>
        <p className='text-muted-foreground'>Loading document...</p>
      </div>
    )
  }

  if (!assignment) return null

  const fields: FormField[] = assignment.template.formSchema ?? []
  const comprehensionQuestions: ComprehensionQuestionForClient[] =
    assignment.template.questions ?? []
  const isRiskAssessment = assignment.template.sourceType === 'risk-assessment'
  const riskAssessment = assignment.template.riskAssessment
  // A risk assessment must be read before the questions and signature
  const canSign = !isRiskAssessment || (!!riskAssessment && hasRead)

  return (
    <div className='max-w-2xl mx-auto space-y-6 p-6'>
      <PageHeader
        title={assignment.template.title}
        description={[
          assignment.template.description,
          assignment.template.reviewDueAt &&
            `Document review date: ${new Date(assignment.template.reviewDueAt).toLocaleDateString('en-GB')}`
        ]
          .filter(Boolean)
          .join(' · ')}
        backHref='/customer/documents'
        backLabel='Back to Documents'
      />

      {updatedMessage && (
        <p
          role='alert'
          className='rounded-md border border-destructive p-3 text-sm text-destructive'
        >
          {updatedMessage}
        </p>
      )}

      <form onSubmit={handleSubmit} className='space-y-6'>
        {assignment.template.sourceType === 'upload' ? (
          <>
            <PDFRenderer
              pdfData={pdfData}
              isLoading={isPdfLoading}
              fileName={assignment.template.sourceDocFileName ?? 'document.pdf'}
            />

            {assignment.template.uploadMode === 'fill-and-return' && (
              <div className='space-y-3'>
                <div>
                  <h2 className='text-lg font-semibold'>
                    Upload your completed copy
                  </h2>
                  <p className='text-sm text-muted-foreground'>
                    Download the document above, fill it in, then upload your
                    completed copy here before signing.
                  </p>
                </div>
                <div className='flex items-center gap-2'>
                  <input
                    ref={submissionInputRef}
                    id='submission-file'
                    type='file'
                    className='hidden'
                    onChange={handleSubmissionFileSelected}
                    disabled={isSubmitting || isUploadingSubmission}
                  />
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    disabled={isSubmitting || isUploadingSubmission}
                    onClick={() => submissionInputRef.current?.click()}
                  >
                    {isUploadingSubmission ? (
                      <>
                        <Loader2 className='mr-2 h-3 w-3 animate-spin' />
                        Uploading...
                      </>
                    ) : (
                      <>
                        <Paperclip className='mr-2 h-3 w-3' />
                        {submission ? 'Replace file' : 'Choose file'}
                      </>
                    )}
                  </Button>
                  {submission && (
                    <div className='flex items-center gap-1 text-sm text-muted-foreground'>
                      <span>{submission.fileName}</span>
                      {!isSubmitting && (
                        <button
                          type='button'
                          onClick={() => setSubmission(null)}
                          className='text-muted-foreground hover:text-destructive'
                          aria-label='Remove file'
                        >
                          <X className='h-3 w-3' />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        ) : isRiskAssessment ? (
          riskAssessment ? (
            <>
              <RiskAssessmentView
                content={riskAssessment}
                reviewDueAt={assignment.template.reviewDueAt}
                layout='cards'
              />
              {fields
                .filter((f) => isFieldVisible(f, formValues))
                .map((field) => (
                  <FormFieldRenderer
                    key={field.id}
                    field={field}
                    value={formValues[field.id]}
                    onChange={(value) => setValue(field.id, value)}
                    disabled={isSubmitting}
                    onUploadFile={(file) => uploadFieldFile(field.id, file)}
                  />
                ))}
              <Label className='flex min-h-12 cursor-pointer items-center gap-3 rounded-md border p-3'>
                <Checkbox
                  className='h-6 w-6'
                  checked={hasRead}
                  onCheckedChange={(checked) => {
                    setHasRead(checked === true)
                    if (checked !== true) setSignatureDataUrl(null)
                  }}
                  disabled={isSubmitting}
                />
                I have read this risk assessment
              </Label>
            </>
          ) : (
            <p className='text-muted-foreground'>
              This risk assessment is not ready to sign.
            </p>
          )
        ) : fields.length === 0 ? (
          <p className='text-muted-foreground'>
            This document has no form fields. Click below to confirm completion.
          </p>
        ) : (
          <div className='space-y-5'>
            {fields
              .filter((f) => isFieldVisible(f, formValues))
              .map((field) => (
                <FormFieldRenderer
                  key={field.id}
                  field={field}
                  value={formValues[field.id]}
                  onChange={(value) => setValue(field.id, value)}
                  disabled={isSubmitting}
                  onUploadFile={(file) => uploadFieldFile(field.id, file)}
                />
              ))}
          </div>
        )}

        {canSign && comprehensionQuestions.length > 0 && (
          <>
            <Separator />
            <div className='space-y-4'>
              <div>
                <h2 className='text-lg font-semibold'>Comprehension Check</h2>
                <p className='text-sm text-muted-foreground'>
                  Answer the following questions to confirm you have read and
                  understood this document.
                </p>
              </div>
              {comprehensionQuestions.map((q, index) => {
                const failed = failedQuestionIds.includes(q.id)
                return (
                  <div key={q.id} className='grid gap-2'>
                    <Label className={failed ? 'text-destructive' : undefined}>
                      {index + 1}. {q.question}
                      <span className='ml-1 text-destructive'>*</span>
                    </Label>
                    <RadioGroup
                      value={answerValues[q.id] ?? ''}
                      onValueChange={(value) => setAnswer(q.id, value)}
                      disabled={isSubmitting}
                      className='gap-2'
                    >
                      {q.options.map((option) => (
                        <div key={option} className='flex items-center gap-2'>
                          <RadioGroupItem
                            value={option}
                            id={`cq-${q.id}-${option}`}
                          />
                          <Label
                            htmlFor={`cq-${q.id}-${option}`}
                            className='cursor-pointer font-normal'
                          >
                            {option}
                          </Label>
                        </div>
                      ))}
                    </RadioGroup>
                    {failed && (
                      <p className='text-xs text-destructive'>
                        Incorrect answer — please try again.
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          </>
        )}

        {canSign && (
          <>
            <Separator />
            <div className='space-y-3'>
              <div>
                <h2 className='text-lg font-semibold'>Declaration</h2>
                <p className='text-sm text-muted-foreground'>
                  By entering your full name below, you confirm that you have
                  read and understood this document and agree to comply with its
                  requirements. The name must match your account name exactly.
                </p>
              </div>
              <div className='grid gap-2'>
                <Label
                  htmlFor='declaration-name'
                  className={declarationError ? 'text-destructive' : undefined}
                >
                  Full name
                  <span className='ml-1 text-destructive'>*</span>
                </Label>
                <Input
                  id='declaration-name'
                  value={declarationName}
                  onChange={(e) => {
                    setDeclarationName(e.target.value)
                    setDeclarationError(null)
                  }}
                  disabled={isSubmitting}
                  placeholder={accountName || 'Type your full name to sign'}
                />
                {accountName && !declarationError && (
                  <p className='text-xs text-muted-foreground'>
                    Enter your name as it appears in your account: {accountName}
                  </p>
                )}
                {declarationError && (
                  <p className='text-xs text-destructive'>{declarationError}</p>
                )}
              </div>
              <div className='grid gap-2'>
                <Label
                  className={signatureError ? 'text-destructive' : undefined}
                >
                  Signature
                  <span className='ml-1 text-destructive'>*</span>
                </Label>
                <SignaturePad
                  key={readCount}
                  onChange={(dataUrl) => {
                    setSignatureDataUrl(dataUrl)
                    if (dataUrl) setSignatureError(false)
                  }}
                  disabled={isSubmitting}
                  error={signatureError}
                />
                {signatureError && (
                  <p className='text-xs text-destructive'>
                    Please sign in the box before submitting.
                  </p>
                )}
              </div>
              <div className='grid gap-2'>
                <Label
                  htmlFor='current-password'
                  className={passwordError ? 'text-destructive' : undefined}
                >
                  Confirm your password
                  <span className='ml-1 text-destructive'>*</span>
                </Label>
                <PasswordInput
                  id='current-password'
                  value={currentPassword}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                    setCurrentPassword(e.target.value)
                    setPasswordError(null)
                  }}
                  disabled={isSubmitting}
                  placeholder='••••••••'
                  autoComplete='current-password'
                />
                <p className='text-xs text-muted-foreground'>
                  Re-enter your account password to confirm it&apos;s you
                  signing — useful if someone else has access to this device.
                </p>
                {passwordError && (
                  <p className='text-xs text-destructive'>{passwordError}</p>
                )}
              </div>
            </div>
          </>
        )}

        <div className='flex gap-3'>
          <Button
            type='button'
            variant='outline'
            onClick={() => router.push('/customer/documents')}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button type='submit' disabled={isSubmitting || !canSign}>
            {isSubmitting ? 'Submitting...' : 'Submit & Complete'}
          </Button>
        </div>
      </form>
    </div>
  )
}
