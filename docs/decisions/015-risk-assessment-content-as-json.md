# ADR-015 — Risk-assessment content as JSON on DocumentTemplate

**Context:** Minato will import Simon's library of about 860 Word risk assessments as structured web content, and let companies copy, rate, edit and complete them ([plan](../roadmap/plan-small-market.md), workstream 1). An RA has a header (process, notices, location, review period, assessor and date) and an ordered table of hazard rows, each with two 5×5 ratings. The content needs versioning, diffing, approval and assignment like any other template.

**Decision:** A new `sourceType 'risk-assessment'` on `DocumentTemplate`, with the whole RA in one nullable JSONB column, `riskAssessment` (`RiskAssessmentContent`, `src/types/risk-assessment.ts`). No separate `RiskAssessment` or `Hazard` tables.

- Hazard rows carry a stable `id`, so version diffs match rows the same way as form fields and questions.
- A rating stores only likelihood and severity (1–5). Score and band are derived on display from a `RiskMatrix` (`src/lib/risk-matrix.ts`), so band thresholds can change without rewriting data. A signed PDF freezes what was shown.
- `isRiskAssessmentContent` checks shape at the boundary (API, import, stored JSON). `getCompletionIssues` decides whether a company draft can be completed.

**Why:** The RA is always read, written, versioned and signed as one document, never queried row by row. This matches `formSchema` and `questions`, which are JSON for the same reason. It reuses `TemplateVersionHistory` snapshots, P24 review dates and P25 approval unchanged. Relational hazard tables would need their own history and copy logic for every version and company copy, for no query we need.

**Consequences:** Cross-RA search over hazards and controls cannot use plain SQL columns. The planned control bank (plan 1.6) is a separate table with a `tsvector`, filled from the JSON on import and save. Validation lives in application code, not database constraints.
