// src/types/risk-assessment-import.ts
// Types for importing Simon's Word risk assessments (plan 1.2). The import
// reads .docx files, parses the standard single-table layout, removes client
// references (D6) and reports every change for approval before anything is
// written (D11).
import type { RiskAssessmentContent } from './risk-assessment'

/** A table cell as laid out on the Word grid */
export interface DocxCell {
  text: string
  /** First grid column the cell occupies (0-based) */
  gridStart: number
  gridSpan: number
  /** 'restart' starts a vertical merge; 'continue' is a merged-away cell */
  vMerge: 'restart' | 'continue' | null
}

export type DocxBlock =
  { kind: 'paragraph'; text: string } | { kind: 'table'; rows: DocxCell[][] }

export type ImportWarningCode =
  | 'unsupported-layout'
  | 'hazard-category-layout'
  | 'no-hazards'
  | 'tabular-content'
  | 'notice-between-hazards'
  | 'hazard-continuation'
  | 'text-outside-table'
  | 'extra-tables'
  | 'unknown-header-label'
  | 'review-period-unparsed'
  | 'signature-blocks-unsupported'

export interface ImportWarning {
  code: ImportWarningCode
  detail?: string
}

/** What the parser found in one file, before sanitising */
export interface ParsedRiskAssessment {
  fileName: string
  /** Base reference, e.g. 'RA066' */
  reference: string
  /** Revision from the file name, e.g. 2 for 'RA066.02' */
  revision: number
  /** Title from the file name, without reference or revision */
  title: string
  /** null when the layout is not the standard one */
  content: RiskAssessmentContent | null
  /** Source values that are deliberately not imported (D1, D5, D8) */
  dropped: {
    /** Header Reference Number as written; the file name's reference wins (D18) */
    reference: string | null
    location: string | null
    assessedBy: string | null
    /** Client, company, site or department values from the header (D6) */
    clientDetails: string[]
    dates: string[]
    ratingCount: number
    signatureRowCount: number
  }
  warnings: ImportWarning[]
}

export interface SanitiseConfig {
  /**
   * Client or site terms and their replacement. An empty replacement
   * removes the term, with its brackets when it was bracketed.
   */
  clientTerms: Record<string, string>
  /** Title overrides by file name */
  titles: Record<string, string>
  /** File names to leave out of the import entirely */
  exclude: string[]
}

export type SensitiveFlagKind =
  | 'postcode'
  | 'phone'
  | 'email'
  | 'company-name'
  | 'client-detail'
  | 'assessor-name'

export interface SensitiveFlag {
  kind: SensitiveFlagKind
  field: string
  match: string
}

export interface SanitiseChange {
  field: string
  before: string
  after: string
}

export interface ImportCandidate {
  importKey: string
  fileName: string
  title: string
  content: RiskAssessmentContent
  changes: SanitiseChange[]
  flags: SensitiveFlag[]
  warnings: ImportWarning[]
  needsReview: boolean
}

export interface ControlSuggestionCandidate {
  hazard: string
  control: string
  /** File the control came from */
  source: string
}
