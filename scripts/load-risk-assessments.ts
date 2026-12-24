// Loads the library RAs from an import dry run into the database (plan 1.2).
// Each RA becomes an approved, library-owned template in the given tenant.
// Re-running skips RAs that are already loaded, because the import key is the
// template id. Each new RA is logged as an import by the given user.
//
// Usage:
//   npx tsx --env-file=.env.local scripts/load-risk-assessments.ts --preview "<preview.json>" --tenant <tenantId> --actor <userId> [--dry-run]
//   npx tsx --env-file=.env.local scripts/load-risk-assessments.ts --preview "<preview.json>" --tenant <tenantId> --remove
import { readFileSync } from 'node:fs'

import type { Prisma } from '../src/generated/prisma/client'
import prisma from '../src/lib/prisma'
import { libraryTemplateRow } from '../src/lib/risk-assessment-load'
import { ActivityType } from '../src/types/activity-log'
import type { ImportCandidate } from '../src/types/risk-assessment-import'

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`)
  return index === -1 ? undefined : process.argv[index + 1]
}

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

async function main() {
  const preview = argument('preview')
  const tenantId = argument('tenant')
  const actor = argument('actor')
  const dryRun = process.argv.includes('--dry-run')
  const remove = process.argv.includes('--remove')

  if (!preview || !tenantId) {
    fail('Usage: --preview <preview.json> --tenant <tenantId> [--actor <userId>] [--dry-run | --remove]')
  }

  const report = JSON.parse(readFileSync(preview, 'utf8')) as {
    candidates: ImportCandidate[]
  }
  // Reference order, so the review dates stagger the same way every run
  const candidates = [...report.candidates].sort((a, b) =>
    a.fileName.localeCompare(b.fileName)
  )
  const keys = candidates.map((c) => c.importKey)

  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } })
  if (!tenant) fail(`No tenant with id ${tenantId}`)

  if (remove) {
    const result = await prisma.documentTemplate.deleteMany({
      where: {
        tenantId,
        sourceType: 'risk-assessment',
        category: 'Risk Assessment',
        id: { in: keys }
      }
    })
    console.warn(`Removed ${result.count} imported risk assessments from ${tenant.name}`)
    return
  }

  const existing = new Set(
    (
      await prisma.documentTemplate.findMany({
        where: { id: { in: keys } },
        select: { id: true }
      })
    ).map((t) => t.id)
  )

  const importedAt = new Date()
  const rows = candidates
    .map((c, index) =>
      libraryTemplateRow(c, {
        tenantId,
        importedAt,
        index,
        total: candidates.length
      })
    )
    .filter((row) => !existing.has(row.id))

  console.warn(
    `${candidates.length} in the report, ${existing.size} already loaded, ${rows.length} to load into ${tenant.name}`
  )
  if (dryRun || rows.length === 0) return

  if (!actor) fail('--actor <userId> is needed to log the import')
  const user = await prisma.user.findUnique({ where: { id: actor } })
  if (!user) fail(`No user with id ${actor}`)

  // Prisma needs plain JSON for the riskAssessment column
  const data = rows.map((row) => ({
    ...row,
    riskAssessment: JSON.parse(
      JSON.stringify(row.riskAssessment)
    ) as Prisma.InputJsonValue
  }))

  await prisma.$transaction([
    prisma.documentTemplate.createMany({ data, skipDuplicates: true }),
    prisma.activityLog.createMany({
      data: rows.map((row) => ({
        userId: user.id,
        userName: user.displayName,
        fileName: row.title,
        activityType: ActivityType.IMPORT,
        ipAddress: ''
      }))
    })
  ])
  console.warn(`Loaded ${rows.length} risk assessments`)
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
