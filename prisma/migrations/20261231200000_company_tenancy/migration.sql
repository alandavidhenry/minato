-- A CustomerCompany is now the tenant boundary (ADR-016).

-- 1. Three roles. Tenant Admin already had the same rights as Platform Admin.
--    Tenant Staff keeps its login but loses all access until reassigned.
UPDATE "User" SET "role" = 'Platform Admin' WHERE "role" = 'Tenant Admin';
UPDATE "User" SET "role" = 'Customer User' WHERE "role" = 'Tenant Staff';

-- 2. Company status, plan and terms
ALTER TABLE "CustomerCompany" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'active';
ALTER TABLE "CustomerCompany" ADD COLUMN "plan" TEXT NOT NULL DEFAULT 'full';
ALTER TABLE "CustomerCompany" ADD COLUMN "termsAcceptedAt" TIMESTAMP(3);

-- 3. One folder per company. Stop rather than guess when two companies share
--    one: their files are already mixed and need sorting out by hand.
DO $$
DECLARE
  clashes TEXT;
BEGIN
  SELECT string_agg(DISTINCT a."folderPath", ', ') INTO clashes
  FROM "CustomerCompany" a
  JOIN "CustomerCompany" b ON a."id" <> b."id"
  WHERE a."folderPath" = b."folderPath"
     OR left(b."folderPath", length(a."folderPath") + 1) = a."folderPath" || '/';
  IF clashes IS NOT NULL THEN
    RAISE EXCEPTION 'Companies share or nest a storage folder: %. Give each its own folder first.', clashes;
  END IF;

  SELECT string_agg("folderPath", ', ') INTO clashes
  FROM "CustomerCompany"
  WHERE split_part("folderPath", '/', 1) IN
    ('assignment-submissions', 'completions', 'form-uploads', 'template-uploads', 'templates');
  IF clashes IS NOT NULL THEN
    RAISE EXCEPTION 'Companies use a system storage folder: %. Move them first.', clashes;
  END IF;
END $$;

UPDATE "CustomerCompany"
SET "folderPath" =
  coalesce(
    nullif(trim(BOTH '-' FROM lower(regexp_replace("name", '[^a-zA-Z0-9]+', '-', 'g'))), ''),
    'company'
  ) || '-' || lower(right("id", 8))
WHERE "folderPath" IS NULL OR "folderPath" = '';

CREATE UNIQUE INDEX "CustomerCompany_folderPath_key" ON "CustomerCompany"("folderPath");

-- 4. Access set by the Customer Admin, and deactivation
ALTER TABLE "User" ADD COLUMN "companyPermissions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "User" ADD COLUMN "deactivatedAt" TIMESTAMP(3);

-- 5. Activity by company
ALTER TABLE "ActivityLog" ADD COLUMN "companyId" TEXT;
UPDATE "ActivityLog" log SET "companyId" = u."customerCompanyId"
FROM "User" u WHERE u."id" = log."userId" AND u."customerCompanyId" IS NOT NULL;
CREATE INDEX "ActivityLog_companyId_timestamp_idx" ON "ActivityLog"("companyId", "timestamp");
