-- Structured content for 'risk-assessment' templates (ADR-015):
-- hazards, 5x5 ratings, location, review period and assessment record.

-- AlterTable
ALTER TABLE "DocumentTemplate" ADD COLUMN "riskAssessment" JSONB;
