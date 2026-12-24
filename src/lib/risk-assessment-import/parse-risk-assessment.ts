// Parses one Word risk assessment in the standard single-table layout
// (plan 1.2) into library content. Header values that must not be imported
// (location, dates, assessor, H/M/L ratings) are recorded in `dropped` so the
// report can show them. Columns are mapped by header label and grid
// position, so merged and missing columns still land in the right field.
import type { RiskHazard, SignatureBlock } from '@/types/risk-assessment'
import type {
  DocxBlock,
  DocxCell,
  ImportWarning,
  ParsedRiskAssessment
} from '@/types/risk-assessment-import'

import {
  isHazardCategoryTable,
  readHazardCategoryTable
} from './parse-hazard-category'
import { parseReviewPeriod } from './parse-review-period'

type ColumnKind =
  | 'hazard'
  | 'persons'
  | 'rating'
  | 'existing'
  | 'further'
  | 'residual'
  | 'unknown'

interface Column {
  kind: ColumnKind
  start: number
  end: number
}

type HazardField =
  'hazard' | 'personsAtRisk' | 'existingControls' | 'furtherActions'

const FIELD_BY_KIND: Partial<Record<ColumnKind, HazardField>> = {
  hazard: 'hazard',
  persons: 'personsAtRisk',
  existing: 'existingControls',
  further: 'furtherActions',
  unknown: 'existingControls'
}

const FILE_NAME = /^(RA\d{3}[A-Z]?)\.(\d+)\s*[-–—]\s*(.+?)\s*\.docx$/i

export function parseFileName(
  fileName: string
): { reference: string; revision: number; title: string } | null {
  const match = FILE_NAME.exec(fileName)
  if (!match) return null
  return {
    reference: match[1].toUpperCase(),
    revision: Number.parseInt(match[2], 10),
    title: match[3]
  }
}

function columnKind(label: string): ColumnKind {
  const text = label.toUpperCase()
  if (text.includes('HAZARD')) return 'hazard'
  if (text.includes('AT RISK') || text.includes('PERSONS')) return 'persons'
  if (text.includes('RESIDUAL')) return 'residual'
  if (text.includes('RATING') || text.includes('SCORE')) return 'rating'
  if (text.includes('EXISTING')) return 'existing'
  if (text.includes('FURTHER') || text.includes('ADDITIONAL')) return 'further'
  return 'unknown'
}

// The hazard table's header: first column names hazards (or 'AREA WITH
// KNOWN HAZARDS') and another column holds controls.
function isHazardHeader(row: DocxCell[]): boolean {
  const first = row.find((c) => c.text !== '')
  return (
    first !== undefined &&
    first.text.toUpperCase().includes('HAZARD') &&
    row.some((c) => c !== first && /CONTROL/i.test(c.text))
  )
}

function overlaps(cell: DocxCell, column: Column): boolean {
  return (
    cell.gridStart < column.end && cell.gridStart + cell.gridSpan > column.start
  )
}

type HeaderLabel =
  | 'location'
  | 'reference'
  | 'process'
  | 'date'
  | 'review-period'
  | 'assessor'
  | 'persons'
  | 'client'

function headerLabel(text: string): HeaderLabel | 'unknown' | null {
  const label = text.replace(/:\s*$/, '').trim().toLowerCase()
  const known: [RegExp, HeaderLabel][] = [
    [/^location/, 'location'],
    [/^ref(erence)?\b/, 'reference'],
    [/^(assessment of|process|activity|task|work activity)/, 'process'],
    [/^(persons|those) at risk/, 'persons'],
    [/^(client|customer|company|site|(relevant )?department)\b/, 'client'],
    [/^(maximum )?review period|^maximum review/, 'review-period'],
    [/date|review/, 'date'],
    [/^assess(ed|or)\b/, 'assessor']
  ]
  if (label.length <= 40) {
    for (const [pattern, kind] of known) {
      if (pattern.test(label)) return kind
    }
  }
  return text.trim().endsWith(':') ? 'unknown' : null
}

const SIGNATURE =
  /^((print\s+)?name|sign(ed|ature)|date|position|by signing)\b/i

function isSignatureRow(texts: string[]): boolean {
  return texts.every((t) => SIGNATURE.test(t))
}

// The role under a 'Signed' label, e.g. 'Signed (Mentor / Manager)'
function signatureRole(text: string): string | null {
  const role = text
    .replace(/^signed\b/i, '')
    .replace(/[()]/g, ' ')
    .replace(/:\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim()
  return role || null
}

const MAX_SIGNATURE_BLOCKS = 2

function appendText(current: string, text: string): string {
  if (!text) return current
  return current ? `${current}\n${text}` : text
}

export function parseRiskAssessment(
  fileName: string,
  blocks: DocxBlock[]
): ParsedRiskAssessment {
  const names = parseFileName(fileName)
  const result: ParsedRiskAssessment = {
    fileName,
    reference: names?.reference ?? '',
    revision: names?.revision ?? 0,
    title: names?.title ?? fileName.replace(/\.docx$/i, ''),
    content: null,
    dropped: {
      reference: null,
      location: null,
      assessedBy: null,
      clientDetails: [],
      dates: [],
      ratingCount: 0,
      signatureRowCount: 0
    },
    warnings: []
  }
  if (!names) {
    result.warnings.push({ code: 'unsupported-layout', detail: 'file name' })
    return result
  }

  const hazardCategory = blocks.find(
    (b): b is Extract<DocxBlock, { kind: 'table' }> =>
      b.kind === 'table' && isHazardCategoryTable(b.rows)
  )
  if (hazardCategory) {
    result.content = readHazardCategoryTable(
      names.reference,
      hazardCategory.rows,
      result.dropped
    )
    result.warnings.push({ code: 'hazard-category-layout' })
    return result
  }

  const main = blocks.find(
    (b): b is Extract<DocxBlock, { kind: 'table' }> =>
      b.kind === 'table' && b.rows.some(isHazardHeader)
  )
  if (!main) {
    result.warnings.push({ code: 'unsupported-layout' })
    return result
  }

  const warnings: ImportWarning[] = []
  const warnOnce = (code: ImportWarning['code']) => {
    if (!warnings.some((w) => w.code === code)) warnings.push({ code })
  }
  const notices: string[] = []
  const notes: string[] = []
  const signatureBlocks: SignatureBlock[] = []
  const hazards: RiskHazard[] = []
  let processOrActivity = ''
  let defaultPersons = ''
  let reviewPeriodMonths: number | null = null

  for (const block of blocks) {
    if (block === main) {
      processOrActivity = readMainTable(block.rows)
    } else if (block.kind === 'paragraph') {
      notices.push(block.text)
      warnOnce('text-outside-table')
    } else {
      for (const r of block.rows) {
        const texts = r.map((c) => c.text).filter((t) => t !== '')
        if (texts.length > 0) {
          notices.push(texts.join(' | '))
          warnOnce('extra-tables')
        }
      }
    }
  }

  if (hazards.length === 0) warnings.push({ code: 'no-hazards' })
  for (const hazard of hazards) {
    if (!hazard.personsAtRisk) hazard.personsAtRisk = defaultPersons
  }

  if (signatureBlocks.length > MAX_SIGNATURE_BLOCKS) {
    warnings.push({ code: 'signature-blocks-unsupported' })
  }
  const keptSignatureBlocks = signatureBlocks.slice(0, MAX_SIGNATURE_BLOCKS)

  result.content = {
    // The file name's reference is the template's reference (D18)
    reference: names.reference,
    processOrActivity: processOrActivity || names.title,
    notices,
    // Every template has a Notes field, empty when there is nothing in it (D13)
    notes: notes.join('\n'),
    hazards,
    reviewPeriodMonths,
    signatureBlocks:
      keptSignatureBlocks.length > 0 ? keptSignatureBlocks : [{ role: null }]
  }
  result.warnings = warnings
  return result

  // Reads the header block, the hazard header and the hazard rows. Returns
  // the process or activity named in the header.
  function readMainTable(rows: DocxCell[][]): string {
    const headerIndex = rows.findIndex(isHazardHeader)
    let process = ''

    for (const r of rows.slice(0, headerIndex)) {
      process = readHeaderRow(r) || process
    }

    const columns: Column[] = rows[headerIndex].map((c) => ({
      kind: columnKind(c.text),
      start: c.gridStart,
      end: c.gridStart + c.gridSpan
    }))
    const hazardColumn = columns.find((c) => c.kind === 'hazard') as Column
    let pendingNotices: string[] = []

    rows.slice(headerIndex + 1).forEach((r, index) => {
      if (r.every((c) => c.text === '')) return
      if (index === 0 && isSubHeader(r, hazardColumn)) return

      const hazardCell = r.find((c) => overlaps(c, hazardColumn))
      const isHazardRow =
        hazardCell !== undefined &&
        hazardCell.gridStart >= hazardColumn.start &&
        hazardCell.gridStart + hazardCell.gridSpan <= hazardColumn.end

      if (!isHazardRow) {
        pendingNotices.push(...readOtherRow(r, hazards.length === 0))
        return
      }

      const fields: Record<HazardField, string> = {
        hazard: '',
        personsAtRisk: '',
        existingControls: '',
        furtherActions: ''
      }
      for (const cell of r) {
        if (!cell.text) continue
        const kinds = columns
          .filter((c) => overlaps(cell, c))
          .map((c) => c.kind)
        const kind = kinds.includes('hazard')
          ? 'hazard'
          : kinds.includes('existing')
            ? 'existing'
            : kinds.includes('further')
              ? 'further'
              : (kinds[0] ?? 'unknown')
        const field = FIELD_BY_KIND[kind]
        if (field) fields[field] = appendText(fields[field], cell.text)
        else result.dropped.ratingCount++
      }

      const merged = hazardCell.vMerge === 'continue'
      const previous = hazards[hazards.length - 1]
      if ((merged || fields.hazard === '') && previous) {
        if (!merged) warnOnce('hazard-continuation')
        previous.personsAtRisk = appendText(
          previous.personsAtRisk,
          fields.personsAtRisk
        )
        previous.existingControls = appendText(
          previous.existingControls,
          fields.existingControls
        )
        previous.furtherActions = appendText(
          previous.furtherActions,
          fields.furtherActions
        )
        return
      }

      for (const notice of pendingNotices) {
        if (hazards.length > 0) {
          warnings.push({ code: 'notice-between-hazards', detail: notice })
        }
      }
      pendingNotices = []
      hazards.push({ id: `h${hazards.length + 1}`, ...fields })
    })

    return process
  }

  function isSubHeader(r: DocxCell[], hazardColumn: Column): boolean {
    const hazardCell = r.find((c) => overlaps(c, hazardColumn))
    return (
      hazardCell?.vMerge === 'continue' ||
      r.some((c) => /use matrix/i.test(c.text))
    )
  }

  // A row that is not a hazard: a notice, a signature line or a small table.
  // A single line above the first hazard is a note for the Notes field (D17).
  // Returns notices that are plain text (for the between-hazards check).
  function readOtherRow(r: DocxCell[], beforeHazards: boolean): string[] {
    const texts = r.map((c) => c.text).filter((t) => t !== '')
    if (isSignatureRow(texts)) {
      result.dropped.signatureRowCount++
      for (const c of r) {
        if (/^signed\b/i.test(c.text)) {
          signatureBlocks.push({ role: signatureRole(c.text) })
        }
      }
      return []
    }
    // Left off the library for now (D22)
    if (
      texts.length === 1 &&
      /^this risk assessment is to be signed/i.test(texts[0])
    ) {
      result.dropped.signatureRowCount++
      return []
    }
    if (texts.length >= 3) {
      notices.push(texts.join(' | '))
      warnOnce('tabular-content')
      return []
    }
    if (beforeHazards && texts.length === 1) {
      notes.push(texts[0])
      return []
    }
    notices.push(...texts)
    return texts
  }

  // One row of the header block. Returns the process or activity if the row
  // holds it.
  function readHeaderRow(r: DocxCell[]): string {
    const filled = r.filter((c) => c.text !== '')
    if (filled.length === 1 && headerLabel(filled[0].text) === null) {
      if (!/^risk assessment\b/i.test(filled[0].text))
        notices.push(filled[0].text)
      return ''
    }

    let process = ''
    for (let i = 0; i < r.length; i++) {
      const text = r[i].text
      const label = text ? headerLabel(text) : null
      if (label === null) {
        if (text) notices.push(text)
        continue
      }
      const next = r[i + 1]
      const value =
        next && next.text && headerLabel(next.text) === null ? next.text : ''
      if (next && value) i++

      if (label === 'location') result.dropped.location = value || null
      else if (label === 'reference') result.dropped.reference = value || null
      else if (label === 'process') process = value
      else if (label === 'review-period' && value) {
        // The period is the first line. Anything after it is a note (D17).
        const [period, ...rest] = value.split('\n')
        const months = parseReviewPeriod(period)
        if (months === null) {
          warnings.push({ code: 'review-period-unparsed', detail: value })
        }
        reviewPeriodMonths = months
        if (rest.length > 0) notes.push(rest.join('\n'))
      } else if (label === 'date' && value) result.dropped.dates.push(value)
      else if (label === 'assessor') result.dropped.assessedBy = value || null
      else if (label === 'persons') defaultPersons = value
      else if (label === 'client' && value) {
        result.dropped.clientDetails.push(value)
      } else if (label === 'unknown') {
        warnings.push({ code: 'unknown-header-label', detail: text })
      }
    }
    return process
  }
}
