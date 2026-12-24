// Parses the ten COSHH "Hazard Category Assessment" documents (RA200–209).
// They are not hazard tables but headed sections, so they are mapped onto
// risk-assessment content: one hazard per route of exposure, one for use,
// handling and storage (administrative controls, general procedures, PPE),
// and the introduction, first aid and important information as notices.
// Imports in this layout are always flagged for review.
import type { RiskAssessmentContent, RiskHazard } from '@/types/risk-assessment'
import type {
  DocxCell,
  ParsedRiskAssessment
} from '@/types/risk-assessment-import'

import { parseReviewPeriod } from './parse-review-period'

type Dropped = ParsedRiskAssessment['dropped']

const HEADINGS: [RegExp, string][] = [
  [/^hazard control$/i, 'introduction'],
  [/^administrative controls$/i, 'Administrative controls'],
  [/^route of exposure\s*[-–]\s*(\w+)/i, 'route'],
  [/^general procedures/i, 'General procedures and control measures'],
  [/^personal protective equipment$/i, 'Personal protective equipment'],
  [/^first aid arrangements$/i, 'first aid'],
  [/^important information/i, 'important']
]

function heading(text: string): string | null {
  for (const [pattern, name] of HEADINGS) {
    const match = pattern.exec(text.trim())
    if (match)
      return name === 'route' ? `route:${match[1].toLowerCase()}` : name
  }
  return null
}

export function isHazardCategoryTable(rows: DocxCell[][]): boolean {
  const texts = rows.flatMap((r) => r.map((c) => c.text))
  return (
    texts.some((t) => /^hazard category$/i.test(t)) &&
    texts.some((t) => /^route of exposure/i.test(t))
  )
}

export function readHazardCategoryTable(
  reference: string,
  rows: DocxCell[][],
  dropped: Dropped
): RiskAssessmentContent {
  let category = ''
  let persons = ''
  let reviewPeriodMonths: number | null = null
  const notices: string[] = []
  const sections = new Map<string, string>()
  const routes: string[] = []
  let pending: string[] = []
  let inHeader = true

  for (const r of rows) {
    const texts = r.map((c) => c.text).filter((t) => t !== '')
    if (texts.length === 0) continue
    const headings = texts.map(heading)

    if (headings.every((h) => h !== null)) {
      inHeader = false
      pending = headings as string[]
      for (const h of pending) {
        if (h.startsWith('route:')) routes.push(h)
      }
      continue
    }

    if (inHeader) {
      readHeaderPairs(texts)
      continue
    }

    if (pending.length === texts.length) {
      pending.forEach((h, i) => sections.set(h, texts[i]))
      pending = []
      continue
    }

    // Rows that follow an answered heading: first aid label/text pairs
    if (texts.length === 2) {
      notices.push(`First aid, ${texts[0].toLowerCase()}: ${texts[1]}`)
    } else {
      notices.push(texts.join(' | '))
    }
  }

  const intro = sections.get('introduction')
  const firstAid = sections.get('first aid')
  const important = sections.get('important')
  const leadNotices = [
    ...notices.filter((n) => !n.startsWith('First aid, ')),
    ...(intro ? [intro] : []),
    ...(firstAid ? [`First aid: ${firstAid}`] : []),
    ...notices.filter((n) => n.startsWith('First aid, ')),
    ...(important ? [important] : [])
  ]

  const general = [
    'Administrative controls',
    'General procedures and control measures',
    'Personal protective equipment'
  ]
    .filter((h) => sections.has(h))
    .map((h) => `${h}:\n${sections.get(h)}`)
    .join('\n')

  const hazards: RiskHazard[] = [
    {
      id: 'h1',
      hazard: `Use, handling and storage of ${category.toLowerCase()} substances`,
      personsAtRisk: persons,
      existingControls: general,
      furtherActions: ''
    },
    ...routes.map((route, i) => ({
      id: `h${i + 2}`,
      hazard: `Exposure by ${route.slice('route:'.length)}`,
      personsAtRisk: persons,
      existingControls: sections.get(route) ?? '',
      furtherActions: ''
    }))
  ]

  return {
    reference,
    processOrActivity: `Hazardous substances: ${category}`,
    notices: leadNotices,
    hazards,
    notes: '',
    reviewPeriodMonths,
    signatureBlocks: [{ role: null }]
  }

  // Label/value pairs before the first section heading. A single cell is
  // the title or a notice.
  function readHeaderPairs(texts: string[]) {
    if (texts.length === 1) {
      if (!/^control of substances/i.test(texts[0])) notices.push(texts[0])
      return
    }
    for (let i = 0; i + 1 < texts.length; i += 2) {
      const label = texts[i].toLowerCase()
      const value = texts[i + 1]
      if (label.startsWith('hazard category')) category = value
      else if (label.startsWith('persons at risk')) persons = value
      else if (label.startsWith('assessed by')) dropped.assessedBy = value
      else if (/review period|maximum review/.test(label)) {
        // Kept as the template's review period (D14); otherwise shown in the report
        const months = parseReviewPeriod(value)
        if (months === null) dropped.dates.push(value)
        else reviewPeriodMonths = months
      } else if (/date|review/.test(label)) dropped.dates.push(value)
    }
  }
}
