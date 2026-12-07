// One-off: copy legacy Azure Table `activityLogs` rows into Postgres `ActivityLog`.
// Each row keeps its original rowKey as the id, and inserts skip duplicates,
// so the script is safe to re-run.
//
// Usage:
//   npx tsx --env-file=.env.local scripts/backfill-activity-logs.ts --dry-run
//   npx tsx --env-file=.env.local scripts/backfill-activity-logs.ts

import { TableClient } from '@azure/data-tables'

import prisma from '../src/lib/prisma'

const BATCH_SIZE = 500

interface LegacyEntity {
  rowKey?: string
  userId?: string
  userName?: string
  fileName?: string
  activityType?: string
  timestamp?: string
  ipAddress?: string
}

function getTableClient(): TableClient {
  if (process.env.USE_AZURITE === 'true') {
    return TableClient.fromConnectionString(
      'UseDevelopmentStorage=true',
      'activityLogs'
    )
  }
  return TableClient.fromConnectionString(
    process.env.AZURE_STORAGE_CONNECTION_STRING!,
    'activityLogs'
  )
}

function toRow(entity: LegacyEntity) {
  return {
    id: entity.rowKey!,
    userId: entity.userId || 'unknown-user',
    userName: entity.userName ?? '',
    fileName: entity.fileName ?? '',
    activityType: entity.activityType ?? '',
    ipAddress: entity.ipAddress ?? '',
    timestamp: new Date(entity.timestamp ?? Date.now())
  }
}

async function main() {
  const dryRun = process.argv.includes('--dry-run')
  const tableClient = getTableClient()

  let read = 0
  let inserted = 0
  let batch: ReturnType<typeof toRow>[] = []

  async function flush() {
    if (batch.length === 0) return
    if (!dryRun) {
      const result = await prisma.activityLog.createMany({
        data: batch,
        skipDuplicates: true
      })
      inserted += result.count
    }
    batch = []
  }

  for await (const entity of tableClient.listEntities<LegacyEntity>()) {
    if (!entity.rowKey) {
      console.warn('Skipping legacy activity row without rowKey')
      continue
    }
    read++
    batch.push(toRow(entity))
    if (batch.length >= BATCH_SIZE) await flush()
  }
  await flush()

  console.warn(
    dryRun
      ? `Dry run: read ${read} legacy rows, nothing written.`
      : `Read ${read} legacy rows; inserted ${inserted} (the rest already existed).`
  )
}

main()
  .catch((error) => {
    console.error('Backfill failed:', error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
