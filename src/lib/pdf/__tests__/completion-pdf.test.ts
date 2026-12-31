import { describe, expect, it } from 'vitest'

import { extractTextFromPdfBuffer } from '@/lib/document-text-extraction'

import { generateCompletionPDF } from '../completion-pdf'

const ONE_PX_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='

describe('generateCompletionPDF', () => {
  it('renders a PDF buffer for a schema covering every field type', async () => {
    const buffer = await generateCompletionPDF({
      templateTitle: 'Risk Assessment',
      signerName: 'Jane Smith',
      signerEmail: 'jane@example.com',
      signedAt: new Date('2026-01-01T10:00:00Z'),
      companyName: 'Acme Ltd',
      formSchema: [
        { id: 'heading', label: 'Section A', type: 'section', required: false },
        { id: 'name', label: 'Name', type: 'text', required: true },
        { id: 'notes', label: 'Notes', type: 'textarea', required: false },
        { id: 'weight', label: 'Weight', type: 'number', required: false },
        { id: 'agree', label: 'Agree', type: 'checkbox', required: false },
        { id: 'date', label: 'Date', type: 'date', required: false },
        {
          id: 'severity',
          label: 'Severity',
          type: 'select',
          required: false,
          options: ['Low', 'High']
        },
        { id: 'photo', label: 'Photo', type: 'file', required: false }
      ],
      formData: {
        name: 'Jane Smith',
        notes: 'All clear',
        weight: '25',
        agree: true,
        date: '2026-01-01',
        severity: 'High',
        photo: { blobPath: 'form-uploads/x/photo-1-a.png', fileName: 'a.png' }
      },
      declarationName: 'Jane Smith'
    })

    expect(buffer).toBeInstanceOf(Buffer)
    expect(buffer.length).toBeGreaterThan(0)
  }, 15000)

  it('renders a "—" placeholder when a file field has no uploaded value', async () => {
    const buffer = await generateCompletionPDF({
      templateTitle: 'Risk Assessment',
      signerName: 'Jane Smith',
      signerEmail: 'jane@example.com',
      signedAt: new Date('2026-01-01T10:00:00Z'),
      companyName: 'Acme Ltd',
      formSchema: [
        { id: 'photo', label: 'Photo', type: 'file', required: false }
      ],
      formData: {}
    })

    expect(buffer).toBeInstanceOf(Buffer)
  })

  it('embeds a signature image when signatureDataUrl is provided', async () => {
    const buffer = await generateCompletionPDF({
      templateTitle: 'Risk Assessment',
      signerName: 'Jane Smith',
      signerEmail: 'jane@example.com',
      signedAt: new Date('2026-01-01T10:00:00Z'),
      companyName: 'Acme Ltd',
      formSchema: [],
      formData: {},
      declarationName: 'Jane Smith',
      signatureDataUrl: ONE_PX_PNG
    })

    expect(buffer).toBeInstanceOf(Buffer)
    expect(buffer.length).toBeGreaterThan(0)
  })

  it('renders without a signature when signatureDataUrl is omitted', async () => {
    const buffer = await generateCompletionPDF({
      templateTitle: 'Risk Assessment',
      signerName: 'Jane Smith',
      signerEmail: 'jane@example.com',
      signedAt: new Date('2026-01-01T10:00:00Z'),
      companyName: 'Acme Ltd',
      formSchema: [],
      formData: {},
      declarationName: 'Jane Smith'
    })

    expect(buffer).toBeInstanceOf(Buffer)
  })

  it('renders a PDF when a validUntil date is provided', async () => {
    const base = {
      templateTitle: 'Fire Safety Briefing',
      signerName: 'Jane Smith',
      signerEmail: 'jane@example.com',
      signedAt: new Date('2026-01-01T10:00:00Z'),
      companyName: 'Acme Ltd',
      formSchema: [],
      formData: {}
    }
    const without = await generateCompletionPDF(base)
    const withValidity = await generateCompletionPDF({
      ...base,
      validUntil: new Date('2027-01-01T10:00:00Z')
    })

    expect(withValidity).toBeInstanceOf(Buffer)
    expect(withValidity.length).toBeGreaterThan(0)
    expect(withValidity.length).not.toBe(without.length)
  }, 15000)

  it('renders a PDF when a template review date is provided', async () => {
    const base = {
      templateTitle: 'Fire Safety Briefing',
      signerName: 'Jane Smith',
      signerEmail: 'jane@example.com',
      signedAt: new Date('2026-01-01T10:00:00Z'),
      companyName: 'Acme Ltd',
      formSchema: [],
      formData: {}
    }
    const without = await generateCompletionPDF(base)
    const withReview = await generateCompletionPDF({
      ...base,
      templateReviewDueAt: new Date('2027-01-01T10:00:00Z')
    })

    expect(withReview).toBeInstanceOf(Buffer)
    expect(withReview.length).not.toBe(without.length)
  }, 15000)
})

describe('generateCompletionPDF for a risk assessment', () => {
  const base = {
    templateTitle: 'Forklift RA',
    signerName: 'Jane Smith',
    signerEmail: 'jane@example.com',
    signedAt: new Date('2026-12-31T10:00:00Z'),
    companyName: 'Acme Ltd',
    formSchema: [],
    formData: {},
    declarationName: 'Jane Smith',
    signatureDataUrl: ONE_PX_PNG
  }

  it('appends the risk assessment that was signed', async () => {
    const buffer = await generateCompletionPDF({
      ...base,
      riskAssessment: {
        version: 4,
        reviewDueAt: '2028-03-04T00:00:00.000Z',
        content: {
          processOrActivity: 'Loading',
          notices: ['Ask a manager'],
          hazards: [
            {
              id: 'h1',
              hazard: 'Crushing',
              personsAtRisk: 'Drivers',
              existingControls: 'Horn',
              furtherActions: 'Train',
              initialRating: { likelihood: 4, severity: 5 },
              residualRating: { likelihood: 2, severity: 3 }
            }
          ],
          assessment: {
            assessedById: 'u1',
            assessedByName: 'Sam Lee',
            assessedAt: '2026-12-01T09:00:00.000Z'
          }
        }
      }
    })
    const text = await extractTextFromPdfBuffer(buffer)

    for (const part of [
      'Completion Record',
      'Ask a manager',
      'Crushing',
      '20',
      'Sam Lee',
      'Signed version 4',
      '04/03/2028',
      'Total risk bands'
    ]) {
      expect(text).toContain(part)
    }
  }, 30000)

  it('adds nothing for other documents', async () => {
    const text = await extractTextFromPdfBuffer(
      await generateCompletionPDF(base)
    )

    expect(text).not.toContain('Total risk bands')
  }, 15000)
})
