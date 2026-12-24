// Decides what the risk-assessment import would do (plan 1.2): which
// revision of each document is current, the stable key each template is
// imported under, which files are excluded or need review, and which
// archived controls are new enough for the control bank (D7).
import { createHash } from 'node:crypto'

import type {
  ControlSuggestionCandidate,
  ImportCandidate,
  ImportWarningCode,
  ParsedRiskAssessment,
  SanitiseConfig
} from '@/types/risk-assessment-import'

import {
  applyClientTerms,
  findSensitiveText,
  removeAutomatic,
  sanitiseRiskAssessment
} from './sanitise'

// Warnings that do not need a person to look at the result
const BENIGN_WARNINGS: ImportWarningCode[] = ['hazard-continuation']

// Word-overlap (Jaccard) at or above which two controls count as the same
const NEAR_DUPLICATE = 0.8

function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/**
 * Stable key for an imported template: the reference plus a hash of the
 * original title. Variants of one reference get different keys, and the
 * key carries no client names.
 */
export function importKey(reference: string, title: string): string {
  const hash = createHash('sha256')
    .update(normalise(title))
    .digest('hex')
    .slice(0, 8)
  return `${reference}-${hash}`
}

export function selectLatestRevisions(files: ParsedRiskAssessment[]): {
  latest: ParsedRiskAssessment[]
  superseded: ParsedRiskAssessment[]
} {
  const best = new Map<string, ParsedRiskAssessment>()
  for (const file of files) {
    const key = importKey(file.reference, file.title)
    const current = best.get(key)
    if (!current || file.revision > current.revision) best.set(key, file)
  }
  const latest = new Set(best.values())
  return {
    latest: files.filter((f) => latest.has(f)),
    superseded: files.filter((f) => !latest.has(f))
  }
}

export function buildImportCandidates(
  files: ParsedRiskAssessment[],
  config: SanitiseConfig
): {
  candidates: ImportCandidate[]
  excluded: string[]
  unsupported: ParsedRiskAssessment[]
  duplicateTitles: { title: string; fileNames: string[] }[]
} {
  const candidates: ImportCandidate[] = []
  const excluded: string[] = []
  const unsupported: ParsedRiskAssessment[] = []

  for (const file of files) {
    if (config.exclude.includes(file.fileName)) {
      excluded.push(file.fileName)
      continue
    }
    if (!file.content) {
      unsupported.push(file)
      continue
    }
    const { title, content, changes, flags } = sanitiseRiskAssessment(
      file,
      config
    )
    candidates.push({
      importKey: importKey(file.reference, file.title),
      fileName: file.fileName,
      title,
      content,
      changes,
      flags,
      warnings: file.warnings,
      needsReview:
        flags.length > 0 ||
        file.warnings.some((w) => !BENIGN_WARNINGS.includes(w.code))
    })
  }

  // Titles that are the same after sanitising are numbered, e.g. 'Lone
  // Working 1' and 'Lone Working 2', so they can be merged later (D21).
  const byTitle = new Map<string, ImportCandidate[]>()
  for (const c of candidates) {
    const key = normalise(c.title)
    byTitle.set(key, [...(byTitle.get(key) ?? []), c])
  }
  const duplicateTitles: { title: string; fileNames: string[] }[] = []
  for (const group of byTitle.values()) {
    if (group.length < 2) continue
    const ordered = [...group].sort((a, b) =>
      a.fileName.localeCompare(b.fileName)
    )
    duplicateTitles.push({
      title: ordered[0].title,
      fileNames: ordered.map((c) => c.fileName)
    })
    ordered.forEach((c, i) => {
      const before = c.title
      c.title = `${before} ${i + 1}`
      c.changes.push({ field: 'title', before, after: c.title })
    })
  }

  return { candidates, excluded, unsupported, duplicateTitles }
}

const FILLER = /^(no further|no additional|none|n\/a|nil|see (above|below))\b/i

/** Individual control statements from a controls cell */
export function splitControls(text: string): string[] {
  return text
    .split('\n')
    .flatMap((line) => line.split(/(?<=[.!?])\s+(?=[A-Z])/))
    .map((s) => s.trim())
    .filter((s) => s.length >= 12 && !FILLER.test(s))
}

function words(text: string): Set<string> {
  return new Set(
    normalise(text)
      .split(' ')
      .filter((w) => w.length > 2)
  )
}

function similarity(a: Set<string>, b: Set<string>): number {
  let shared = 0
  for (const w of a) if (b.has(w)) shared++
  const union = a.size + b.size - shared
  return union === 0 ? 0 : shared / union
}

function controlsOf(file: ParsedRiskAssessment) {
  return (file.content?.hazards ?? []).flatMap((h) =>
    splitControls(`${h.existingControls}\n${h.furtherActions}`).map(
      (control) => ({ hazard: h.hazard, control })
    )
  )
}

/**
 * Controls from archived or superseded files that are not already in the
 * current library, sanitised, for the control bank. Exact duplicates (after
 * normalising) are dropped, as are near-duplicates for the same hazard.
 * Suggestions that still look client-specific are dropped and counted.
 */
export function extractControlSuggestions(
  sources: ParsedRiskAssessment[],
  current: ParsedRiskAssessment[],
  config: SanitiseConfig
): { suggestions: ControlSuggestionCandidate[]; flaggedCount: number } {
  const known = new Set<string>()
  const byHazard = new Map<string, Set<string>[]>()
  for (const file of current) {
    for (const { hazard, control } of controlsOf(file)) {
      known.add(normalise(control))
      const key = normalise(hazard)
      byHazard.set(key, [...(byHazard.get(key) ?? []), words(control)])
    }
  }

  const suggestions: ControlSuggestionCandidate[] = []
  let flaggedCount = 0
  for (const file of sources) {
    for (const { hazard, control } of controlsOf(file)) {
      const normalised = normalise(control)
      if (known.has(normalised)) continue
      const controlWords = words(control)
      const sameHazard = byHazard.get(normalise(hazard)) ?? []
      if (
        sameHazard.some((w) => similarity(w, controlWords) >= NEAR_DUPLICATE)
      ) {
        continue
      }
      known.add(normalised)

      const clean = removeAutomatic(applyClientTerms(control, config)).text
      const cleanHazard = removeAutomatic(applyClientTerms(hazard, config)).text
      if (
        findSensitiveText(`${cleanHazard}\n${clean}`, 'control', config)
          .length > 0
      ) {
        flaggedCount++
        continue
      }
      suggestions.push({
        hazard: cleanHazard,
        control: clean,
        source: file.fileName
      })
    }
  }
  return { suggestions, flaggedCount }
}
