# ADR-017 — Library matching for AI drafts, not fine-tuning

**Context:** AI drafts of risk assessments should follow the style of Minato's library.

**Decision:** At draft time, send the model the brief plus about five similar risk assessments, found by PostgreSQL full-text search (`src/lib/risk-assessment-draft.ts`, `risk-assessment-library.ts`). Examples come from the approved library and the company's own completed ones, never another company's. Ratings are always left blank. No model is fine-tuned.

**Why:** Matching is cheaper, needs no training run, uses library edits at once, and can show which assessments a draft was based on.

**Revisit when:** `AiGeneration` holds enough drafts to compare with their completed versions.
