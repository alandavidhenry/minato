-- Pending changes to a completed company RA
ALTER TABLE "DocumentTemplate" ADD COLUMN "riskAssessmentDraft" JSONB;

-- Full-text search over a risk assessment's title and every text in it. The
-- index is on an expression, so nothing has to keep a search column up to date.
-- The same expression is in src/lib/risk-assessment-library.ts: change both.
CREATE INDEX "DocumentTemplate_ra_search_idx" ON "DocumentTemplate" USING GIN ((
  setweight(to_tsvector('english'::regconfig, "title"), 'A') ||
  setweight(jsonb_to_tsvector('english'::regconfig, COALESCE("riskAssessment", '{}'::jsonb), '["string"]'::jsonb), 'B')
)) WHERE "sourceType" = 'risk-assessment';
