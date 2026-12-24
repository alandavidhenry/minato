// Risk-assessment import, dry run (plan 1.2, D11). Reads Simon's Word risk
// assessments, parses and sanitises them, and writes a preview and a report
// for approval. Writes nothing to the database.
//
// Usage:
//   npx tsx scripts/import-risk-assessments.ts --source "<folder>" --out "<folder>" [--config <file.json>]
//
// --source  the folder of .docx files; archived versions are read from its Archive subfolder
// --out     where to write preview.json, report.md and config-starter.json; must be outside the repo,
//           because the report quotes client names
// --config  client terms, title overrides and exclusions (see SanitiseConfig)
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync
} from 'node:fs'
import path from 'node:path'

import { strFromU8, unzipSync } from 'fflate'

import { parseDocumentXml } from '../src/lib/risk-assessment-import/docx-document'
import { parseRiskAssessment } from '../src/lib/risk-assessment-import/parse-risk-assessment'
import {
  buildImportCandidates,
  extractControlSuggestions,
  importKey,
  selectLatestRevisions
} from '../src/lib/risk-assessment-import/plan-import'
import {
  EMPTY_SANITISE_CONFIG,
  isGenericLocation
} from '../src/lib/risk-assessment-import/sanitise'

import type {
  ImportCandidate,
  ParsedRiskAssessment,
  SanitiseConfig
} from '../src/types/risk-assessment-import'

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`)
  return index === -1 ? undefined : process.argv[index + 1]
}

function loadConfig(file: string | undefined): SanitiseConfig {
  if (!file) return EMPTY_SANITISE_CONFIG
  const raw = JSON.parse(readFileSync(file, 'utf8')) as Partial<SanitiseConfig>
  return {
    clientTerms: raw.clientTerms ?? {},
    titles: raw.titles ?? {},
    exclude: raw.exclude ?? []
  }
}

function readDocx(file: string): ParsedRiskAssessment {
  const entries = unzipSync(readFileSync(file), {
    filter: (entry) => entry.name === 'word/document.xml'
  })
  const xml = entries['word/document.xml']
  if (!xml) throw new Error('no word/document.xml')
  return parseRiskAssessment(
    path.basename(file),
    parseDocumentXml(strFromU8(xml))
  )
}

function readFolder(folder: string): {
  parsed: ParsedRiskAssessment[]
  lockFiles: number
  unreadable: { fileName: string; error: string }[]
} {
  const parsed: ParsedRiskAssessment[] = []
  const unreadable: { fileName: string; error: string }[] = []
  let lockFiles = 0
  if (!existsSync(folder)) return { parsed, lockFiles, unreadable }
  for (const name of readdirSync(folder).sort()) {
    if (!name.toLowerCase().endsWith('.docx')) continue
    if (name.startsWith('~$')) {
      lockFiles++
      continue
    }
    try {
      parsed.push(readDocx(path.join(folder, name)))
    } catch (error) {
      unreadable.push({ fileName: name, error: String(error) })
    }
  }
  return { parsed, lockFiles, unreadable }
}

// Values seen across files, with how many files and a few examples
class Tally {
  private readonly seen = new Map<string, Set<string>>()

  add(value: string | null | undefined, fileName: string) {
    if (!value) return
    const files = this.seen.get(value) ?? new Set<string>()
    files.add(fileName)
    this.seen.set(value, files)
  }

  rows(): { value: string; count: number; files: string[] }[] {
    return [...this.seen.entries()]
      .map(([value, files]) => ({
        value,
        count: files.size,
        files: [...files]
      }))
      .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
  }
}

function cell(text: string, max = 160): string {
  const flat = text.replace(/\s*\n\s*/g, ' / ').replace(/\|/g, '\\|')
  return flat.length > max ? `${flat.slice(0, max)}…` : flat
}

function tallyTable(title: string, note: string, tally: Tally): string[] {
  const rows = tally.rows()
  const lines = [`### ${title} (${rows.length})`, '', note, '']
  if (rows.length === 0) return [...lines, 'None.', '']
  lines.push('| Value | Files | Examples |', '| --- | --- | --- |')
  for (const r of rows) {
    lines.push(
      `| ${cell(r.value, 80)} | ${r.count} | ${cell(r.files.slice(0, 3).join('; '), 200)} |`
    )
  }
  return [...lines, '']
}

function main() {
  const source = argument('source')
  const out = argument('out')
  if (!source || !out) {
    throw new Error('Usage: --source <folder> --out <folder> [--config <file>]')
  }
  const repo = path.resolve(process.cwd())
  const outDir = path.resolve(out)
  if (outDir === repo || outDir.startsWith(repo + path.sep)) {
    throw new Error(
      '--out must be outside the repository: the report quotes client names.'
    )
  }
  const configFile = argument('config')
  const config = loadConfig(configFile)

  const current = readFolder(source)
  const archive = readFolder(path.join(source, 'Archive'))
  const { latest, superseded } = selectLatestRevisions(current.parsed)
  const plan = buildImportCandidates(latest, config)
  const controls = extractControlSuggestions(
    [...archive.parsed, ...superseded],
    latest,
    config
  )

  // Terms for Alan or Simon to classify in the config (D6, D11)
  // Terms already in the config are classified, so they are not listed again
  const classified = new Set(
    Object.keys(config.clientTerms).map((t) => t.toLowerCase())
  )
  const open = (value: string | null) =>
    value !== null && !classified.has(value.toLowerCase())
  const clientDetails = new Tally()
  const locations = new Tally()
  const assessors = new Tally()
  const found = new Tally()
  for (const file of latest) {
    if (config.exclude.includes(file.fileName)) continue
    for (const d of file.dropped.clientDetails) {
      if (open(d)) clientDetails.add(d, file.fileName)
    }
    const location = file.dropped.location
    if (location && open(location) && !isGenericLocation(location)) {
      locations.add(location, file.fileName)
    }
    const assessor = file.dropped.assessedBy
    if (assessor && open(assessor) && !/aw safety/i.test(assessor)) {
      assessors.add(assessor, file.fileName)
    }
  }
  for (const c of plan.candidates) {
    for (const f of c.flags) {
      found.add(`${f.kind}: ${f.match}`, c.fileName)
    }
  }

  const hazards = plan.candidates.reduce(
    (n, c) => n + c.content.hazards.length,
    0
  )
  const ratings = latest.reduce((n, f) => n + f.dropped.ratingCount, 0)
  const signatures = latest.reduce((n, f) => n + f.dropped.signatureRowCount, 0)
  const changes = plan.candidates.reduce((n, c) => n + c.changes.length, 0)
  const review = plan.candidates.filter((c) => c.needsReview)

  const summary: [string, number | string][] = [
    ['Current .docx files read', current.parsed.length],
    ['Word lock files skipped', current.lockFiles + archive.lockFiles],
    ['Unreadable files', current.unreadable.length + archive.unreadable.length],
    ['Superseded by a later revision (controls only)', superseded.length],
    ['Archive files read (controls only)', archive.parsed.length],
    ['Excluded by config', plan.excluded.length],
    ['Unsupported layout', plan.unsupported.length],
    ['Library risk assessments to import', plan.candidates.length],
    ['… of which need review', review.length],
    ['Hazards', hazards],
    ['H/M/L ratings dropped (D1, D2)', ratings],
    ['Signature rows dropped', signatures],
    ['Sanitisation changes', changes],
    [
      'References corrected to the file name (D18)',
      plan.candidates.reduce(
        (n, c) => n + c.changes.filter((ch) => ch.field === 'reference').length,
        0
      )
    ],
    [
      'Library RAs with two signature blocks',
      plan.candidates.filter(
        (c) => (c.content.signatureBlocks ?? []).length === 2
      ).length
    ],
    [
      'Library RAs with notes text (every RA has a Notes field, D13)',
      plan.candidates.filter((c) => c.content.notes).length
    ],
    ['New controls for the control bank (D7)', controls.suggestions.length],
    ['Archive controls dropped as still client-specific', controls.flaggedCount]
  ]

  const lines: string[] = [
    '# Risk assessment import: dry run',
    '',
    `Generated ${new Date().toISOString()} from \`${source}\`.`,
    `Config: ${configFile ? `\`${configFile}\`` : 'none (no client terms applied yet)'}.`,
    '',
    'Nothing has been written to the database. Approve this report, or adjust the config and run again (D11).',
    '',
    '## Summary',
    '',
    '| | Count |',
    '| --- | --- |',
    ...summary.map(([label, value]) => `| ${label} | ${value} |`),
    '',
    '## Terms to classify',
    '',
    'Bracketed codes, postcodes, phone numbers, emails and company names are removed automatically (D16, D6). Add client names that appear in the text to `clientTerms` (with a replacement, or "" to remove), and files to drop to `exclude`. `config-starter.json` lists the rest.',
    '',
    ...tallyTable(
      'Client, company, site and department values',
      'From header fields such as "Client:" and "Site:". These are dropped; they are listed so they can be added as client terms if they appear in the text.',
      clientDetails
    ),
    ...tallyTable(
      'Non-generic locations',
      'Location is never imported (it is filled in on completion). A value naming a client or place is a likely client term.',
      locations
    ),
    ...tallyTable(
      'Named assessors',
      'Assessed By is never imported (D8). Names other than AW Safety Management are listed in case they appear elsewhere.',
      assessors
    ),
    ...tallyTable(
      'Found in the text',
      'Postcodes, phone numbers, emails, company names, and the values above where they appear in imported text.',
      found
    ),
    `## Needs review (${review.length})`,
    '',
    '| File | Title | Reasons |',
    '| --- | --- | --- |',
    ...review.map(
      (c) =>
        `| ${cell(c.fileName, 90)} | ${cell(c.title, 70)} | ${cell(reasons(c), 220)} |`
    ),
    '',
    `## Sanitisation changes (${changes})`,
    ''
  ]
  for (const c of plan.candidates.filter((x) => x.changes.length > 0)) {
    lines.push(`**${c.fileName}**`, '')
    for (const ch of c.changes) {
      lines.push(`- \`${ch.field}\`: ${cell(ch.before)} → ${cell(ch.after)}`)
    }
    lines.push('')
  }
  if (changes === 0) lines.push('None.', '')

  lines.push(`## Superseded revisions (${superseded.length})`, '')
  for (const s of superseded) {
    const kept = latest.find(
      (l) => importKey(l.reference, l.title) === importKey(s.reference, s.title)
    )
    lines.push(`- ${s.fileName} → kept ${kept?.fileName ?? '?'}`)
  }
  lines.push(
    '',
    `## Titles numbered to keep them unique (D21): ${plan.duplicateTitles.length} groups`,
    ''
  )
  for (const d of plan.duplicateTitles) {
    lines.push(`- ${d.title}: ${d.fileNames.join('; ')}`)
  }
  lines.push(
    '',
    `## Excluded (${plan.excluded.length})`,
    '',
    ...plan.excluded.map((f) => `- ${f}`)
  )
  lines.push('', `## Unsupported or unreadable`, '')
  for (const u of plan.unsupported) {
    lines.push(`- ${u.fileName}: ${u.warnings.map((w) => w.code).join(', ')}`)
  }
  for (const u of [...current.unreadable, ...archive.unreadable]) {
    lines.push(`- ${u.fileName}: ${u.error}`)
  }
  lines.push('')

  mkdirSync(outDir, { recursive: true })
  writeFileSync(
    path.join(outDir, 'preview.json'),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        source,
        config,
        candidates: plan.candidates,
        controlSuggestions: controls.suggestions
      },
      null,
      2
    )
  )
  writeFileSync(path.join(outDir, 'report.md'), lines.join('\n'))
  writeFileSync(
    path.join(outDir, 'config-starter.json'),
    JSON.stringify(
      {
        ...config,
        _toClassify: {
          clientDetails: clientDetails.rows().map((r) => r.value),
          locations: locations.rows().map((r) => r.value),
          assessors: assessors.rows().map((r) => r.value)
        }
      },
      null,
      2
    )
  )

  console.warn(summary.map(([label, value]) => `${label}: ${value}`).join('\n'))
  console.warn(
    `\nWrote preview.json, report.md and config-starter.json to ${outDir}`
  )
}

function reasons(c: ImportCandidate): string {
  const warnings = c.warnings
    .filter((w) => w.code !== 'hazard-continuation')
    .map((w) => (w.detail ? `${w.code} (${cell(w.detail, 50)})` : w.code))
  const flags = c.flags.map((f) => `${f.kind}: ${f.match}`)
  return [...new Set([...warnings, ...flags])].join('; ')
}

main()
