-- A company can require a second person to approve each risk assessment
ALTER TABLE "CustomerCompany" ADD COLUMN "requireSecondApproval" BOOLEAN NOT NULL DEFAULT false;

-- Waiting for approval, and why it was last sent back
ALTER TABLE "DocumentTemplate" ADD COLUMN "riskAssessmentSubmission" JSONB;
ALTER TABLE "DocumentTemplate" ADD COLUMN "riskAssessmentReturn" JSONB;
