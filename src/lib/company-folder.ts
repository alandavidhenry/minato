// src/lib/company-folder.ts
// Where a company's files live in blob storage. The folder is the file
// library's tenant boundary, so it must be unique and never collide with the
// folders the app itself writes to.
import { randomBytes } from 'node:crypto'

import { trimChar } from './trim-char'

/** Top-level folders written by the app, not owned by any company */
export const SYSTEM_FOLDERS: ReadonlySet<string> = new Set([
  'assignment-submissions',
  'completions',
  'form-uploads',
  'template-uploads',
  'templates'
])

/** Signed records inside a company folder. Customers may read, never change. */
export const COMPLETED_FORMS_FOLDER = 'Completed Forms'

function slugify(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/['’"`]/g, '') // drop apostrophes rather than splitting on them
    .replace(/[^a-z0-9]+/g, '-')
  return trimChar(slug, '-').slice(0, 60)
}

/** A readable folder name with a random ending, so two "Acme"s never share */
export function buildCompanyFolderPath(name: string): string {
  return `${slugify(name) || 'company'}-${randomBytes(4).toString('hex')}`
}
