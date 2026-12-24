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

/**
 * Removes every bracketed segment, e.g. '(GEN)' or '(Handy Concrete)' (D16).
 * Used for names only: titles and process or activity lines.
 */
export function removeBrackets(text: string): string {
  return tidy(text.replace(/\s*\([^()]*\)/g, ''))
}

/**
 * Removes postcodes, phone numbers, emails and company names (D6, D16). Each
 * match is returned so the report can show it.
 */
export function removeAutomatic(text: string): {
  text: string
  removed: string[]
} {
  const removed: string[] = []
  let out = text
  for (const [, pattern] of PATTERNS) {
    out = out.replace(pattern, (match) => {
      removed.push(match)
      return ''
    })
  }
  return { text: removed.length > 0 ? tidy(out) : text, removed }
}

// A company name without its legal suffix: 'Acme Ltd' gives 'Acme'
function stripLegalSuffix(name: string): string {
  return name.replace(/\s+(ltd|limited|plc|llp)\.?$/i, '').trim()
}

// The library reference inside a Reference Number value, e.g. 'RA455' from
// 'RA455.01'. Null when the value holds no reference.
function referenceIn(value: string): string | null {
  const match = /RA\d{3}[A-Z]?/i.exec(value)
  return match ? match[0].toUpperCase() : null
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
    {
      field: 'notes',
      get: () => content.notes ?? '',
      set: (v) => (content.notes = v)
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
  if (location && !isGenericLocation(location)) {
    knownTerms.push({ kind: 'client-detail', term: location })
  }

  // Client, company and site values from the header are removed from the
  // text, with and without the legal suffix (D16). A configured term wins.
  const headerRemovals: Record<string, string> = {}
  for (const detail of clientDetails) {
    for (const term of [detail, stripLegalSuffix(detail)]) {
      if (term.length >= 4 && !(term in config.clientTerms)) {
        headerRemovals[term] = ''
      }
    }
  }
  const names: SanitiseConfig = {
    ...config,
    clientTerms: { ...headerRemovals, ...config.clientTerms }
  }

  // The reference is always the file name's (D18). A different Reference
  // Number in the header is replaced, and the change is reported.
  const headerReference = parsed.dropped.reference
  if (headerReference) {
    const written = referenceIn(headerReference)
    if (written !== null && written !== parsed.reference) {
      changes.push({
        field: 'reference',
        before: headerReference,
        after: parsed.reference
      })
    }
  }

  // Names: client terms, then brackets (D16), then postcodes, phone numbers,
  // emails and company names (D6). A title override is used as written.
  const override = config.titles[parsed.fileName]
  const title =
    override ??
    removeAutomatic(removeBrackets(applyClientTerms(parsed.title, names))).text
  if (title !== parsed.title) {
    changes.push({ field: 'title', before: parsed.title, after: title })
  }
  flags.push(...findSensitiveText(title, 'title', config, knownTerms))

  for (const { field, get, set } of textFields(content)) {
    const before = get()
    let after = applyClientTerms(before, names)
    if (field === 'processOrActivity') after = removeBrackets(after)
    after = removeAutomatic(after).text
    if (after !== before) {
      set(after)
      changes.push({ field, before, after })
    }
    flags.push(...findSensitiveText(after, field, config, knownTerms))
  }

  return { title, content, changes, flags }
}
