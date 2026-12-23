// Removes client and site references from parsed risk assessments (D6).
// Configured client terms are replaced; anything else that looks client- or
// person-specific is flagged for Alan or Simon to review (D11). Every change
// is recorded so the dry-run report can show it.
import type { RiskAssessmentContent } from '@/types/risk-assessment'
import type {
  ParsedRiskAssessment,
  SanitiseChange,
  SanitiseConfig,
  SensitiveFlag
} from '@/types/risk-assessment-import'

export const EMPTY_SANITISE_CONFIG: SanitiseConfig = {
  clientTerms: {},
  keepCodes: [],
  titles: {},
  exclude: []
}

const CONSULTANCY = /aw safety/i

const PATTERNS: [SensitiveFlag['kind'], RegExp][] = [
  ['postcode', /\b[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}\b/g],
  ['phone', /(?:\+44\s?\d{4}|\b0\d{3,4})[\s-]?\d{3}[\s-]?\d{3,4}\b/g],
  ['email', /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g],
  [
    'company-name',
    /\b(?:[A-Z][\w&'.-]*\s+){0,4}[A-Z][\w&'.-]*\s+(?:Ltd|Limited|PLC|plc|LLP)\b|\b(?:[A-Z][\w'.-]*\s+){1,3}&\s+Sons\b/g
  ]
]

// Words that make up generic location values such as 'On / Off Client Site'
const GENERIC_LOCATION_WORDS = new Set([
  'on',
  'off',
  'or',
  'and',
  'the',
  'at',
  'in',
  'all',
  'various',
  'site',
  'sites',
  'client',
  'clients',
  "client's",
  'area',
  'areas',
  'location',
  'locations',
  'highway',
  'highways',
  'public',
  'street',
  'streets',
  'road',
  'roads',
  'workshop',
  'workshops',
  'main',
  'production',
  'premises',
  'yard',
  'office',
  'offices',
  'building',
  'buildings',
  'farm'
])

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function termPattern(term: string, flags = 'gi'): RegExp {
  return new RegExp(`(?<![\\w])${escapeRegExp(term)}(?![\\w])`, flags)
}

function tidy(text: string): string {
  return text
    .split('\n')
    .map((line) =>
      line
        .replace(/\(\s*\)/g, '')
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/\s+([,.;:)])/g, '$1')
        .replace(/\(\s+/g, '(')
        .trim()
    )
    .join('\n')
}

export function applyClientTerms(text: string, config: SanitiseConfig): string {
  const terms = Object.entries(config.clientTerms).sort(
    ([a], [b]) => b.length - a.length
  )
  if (terms.length === 0) return text

  let out = text
  for (const [term, replacement] of terms) {
    if (replacement === '') {
      out = out.replace(
        new RegExp(`\\s*\\(\\s*${escapeRegExp(term)}\\s*\\)`, 'gi'),
        ''
      )
    }
    out = out.replace(termPattern(term), replacement)
  }
  return tidy(out)
}

export function isGenericLocation(value: string): boolean {
  return value
    .toLowerCase()
    .split(/[\s/&,()–-]+/)
    .filter((w) => w !== '')
    .every((w) => GENERIC_LOCATION_WORDS.has(w))
}

export function findSensitiveText(
  text: string,
  field: string,
  _config: SanitiseConfig,
  knownTerms: { kind: SensitiveFlag['kind']; term: string }[] = []
): SensitiveFlag[] {
  const flags: SensitiveFlag[] = []
  for (const [kind, pattern] of PATTERNS) {
    for (const match of text.matchAll(pattern)) {
      flags.push({ kind, field, match: match[0] })
    }
  }
  for (const { kind, term } of knownTerms) {
    if (termPattern(term, 'i').test(text)) {
      flags.push({ kind, field, match: term })
    }
  }
  return flags
}

// Every text field of the content, with the name the report uses for it
function textFields(
  content: RiskAssessmentContent
): { field: string; get: () => string; set: (v: string) => void }[] {
  return [
    {
      field: 'processOrActivity',
      get: () => content.processOrActivity,
      set: (v) => (content.processOrActivity = v)
    },
    ...content.notices.map((_, i) => ({
      field: `notices[${i}]`,
      get: () => content.notices[i],
      set: (v: string) => (content.notices[i] = v)
    })),
    ...content.hazards.flatMap((hazard) =>
      (
        [
          'hazard',
          'personsAtRisk',
          'existingControls',
          'furtherActions'
        ] as const
      ).map((key) => ({
        field: `hazards[${hazard.id}].${key}`,
        get: () => hazard[key],
        set: (v: string) => (hazard[key] = v)
      }))
    )
  ]
}

export function sanitiseRiskAssessment(
  parsed: ParsedRiskAssessment,
  config: SanitiseConfig
): {
  title: string
  content: RiskAssessmentContent
  changes: SanitiseChange[]
  flags: SensitiveFlag[]
} {
  if (!parsed.content) {
    throw new Error(`No content parsed from ${parsed.fileName}`)
  }
  const content: RiskAssessmentContent = structuredClone(parsed.content)
  const changes: SanitiseChange[] = []
  const flags: SensitiveFlag[] = []

  const knownTerms: { kind: SensitiveFlag['kind']; term: string }[] = []
  const { assessedBy, clientDetails, location } = parsed.dropped
  if (assessedBy && !CONSULTANCY.test(assessedBy)) {
    knownTerms.push({ kind: 'assessor-name', term: assessedBy })
  }
  for (const detail of clientDetails) {
    knownTerms.push({ kind: 'client-detail', term: detail })
  }
  if (location && !isGenericLocation(location)) {
    knownTerms.push({ kind: 'client-detail', term: location })
  }

  const title =
    config.titles[parsed.fileName] ?? applyClientTerms(parsed.title, config)
  if (title !== parsed.title) {
    changes.push({ field: 'title', before: parsed.title, after: title })
  }
  const keep = new Set(config.keepCodes.map((c) => c.toLowerCase()))
  for (const match of title.matchAll(/\(([^()]+)\)/g)) {
    if (!keep.has(match[1].trim().toLowerCase())) {
      flags.push({ kind: 'bracketed-code', field: 'title', match: match[1] })
    }
  }
  flags.push(...findSensitiveText(title, 'title', config, knownTerms))

  for (const { field, get, set } of textFields(content)) {
    const before = get()
    const after = applyClientTerms(before, config)
    if (after !== before) {
      set(after)
      changes.push({ field, before, after })
    }
    flags.push(...findSensitiveText(after, field, config, knownTerms))
  }

  return { title, content, changes, flags }
}
