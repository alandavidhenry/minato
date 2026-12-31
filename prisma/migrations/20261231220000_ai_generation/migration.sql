-- Which library risk assessment a company copy came from
ALTER TABLE "DocumentTemplate" ADD COLUMN "copiedFromId" TEXT;

-- AI use per company: monthly limits, and evidence of draft quality
CREATE TABLE "AiGeneration" (
    "id" TEXT NOT NULL,
    "customerCompanyId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "model" TEXT,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "request" JSONB,
    "result" JSONB,
    "sourceIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "templateId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiGeneration_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AiGeneration_customerCompanyId_kind_createdAt_idx" ON "AiGeneration"("customerCompanyId", "kind", "createdAt");

CREATE INDEX "AiGeneration_templateId_idx" ON "AiGeneration"("templateId");

ALTER TABLE "AiGeneration" ADD CONSTRAINT "AiGeneration_customerCompanyId_fkey" FOREIGN KEY ("customerCompanyId") REFERENCES "CustomerCompany"("id") ON DELETE CASCADE ON UPDATE CASCADE;
