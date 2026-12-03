-- Reviewer approval gate for tenant-library templates.
-- Existing templates default to 'approved' so nothing already in use is blocked.

-- AlterTable
ALTER TABLE "User" ADD COLUMN "canReviewTemplates" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "DocumentTemplate" ADD COLUMN "approvalStatus" TEXT NOT NULL DEFAULT 'approved',
ADD COLUMN "approvedAt" TIMESTAMP(3),
ADD COLUMN "approvedById" TEXT;

-- CreateTable
CREATE TABLE "TemplateChangeRequest" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "payload" JSONB,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "requestedById" TEXT,
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),
    "decidedById" TEXT,

    CONSTRAINT "TemplateChangeRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TemplateChangeReviewer" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "reviewerId" TEXT NOT NULL,

    CONSTRAINT "TemplateChangeReviewer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TemplateChangeReviewer_requestId_reviewerId_key" ON "TemplateChangeReviewer"("requestId", "reviewerId");

-- AddForeignKey
ALTER TABLE "TemplateChangeRequest" ADD CONSTRAINT "TemplateChangeRequest_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "DocumentTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemplateChangeReviewer" ADD CONSTRAINT "TemplateChangeReviewer_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "TemplateChangeRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemplateChangeReviewer" ADD CONSTRAINT "TemplateChangeReviewer_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
