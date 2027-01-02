-- Saved runs from the owner AI test page, to compare models
CREATE TABLE "AiTestRun" (
    "id" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "brief" JSONB NOT NULL,
    "draftModel" TEXT NOT NULL,
    "reviewModel" TEXT NOT NULL,
    "draftModelInfo" JSONB,
    "reviewModelInfo" JSONB,
    "draftCost" DOUBLE PRECISION,
    "reviewCost" DOUBLE PRECISION,
    "result" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiTestRun_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AiTestRun_createdAt_idx" ON "AiTestRun"("createdAt");
