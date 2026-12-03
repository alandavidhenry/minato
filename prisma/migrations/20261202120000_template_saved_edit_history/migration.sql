-- Snapshots taken when a template is saved without publishing a new version.
ALTER TABLE "TemplateVersionHistory" ADD COLUMN "savedEdit" BOOLEAN NOT NULL DEFAULT false;
