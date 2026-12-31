// Creates the initial Owner admin login (role 'Platform Admin'), using DEFAULT_ADMIN_EMAIL from
// .env.local. Safe to re-run — skips if a user with that email already
// exists. This is the only account that can sign in before any other data
// exists; `npm run db:seed` (prisma/seed.ts) seeds sample companies/
// templates/assignments on top of it.
//
// Optional, for the Playwright suite: when E2E_REVIEWER_EMAIL and
// E2E_REVIEWER_PASSWORD are both set, a second Owner admin is created with
// canReviewTemplates enabled. The suite needs a reviewer who is not the
// requesting admin, because nobody can approve their own template change.
//
//   node scripts/seed-admin.js <password> "Display Name"
const crypto = require('node:crypto')

const bcrypt = require('bcryptjs')
const { Client } = require('pg')

const { loadEnvLocal } = require('./load-env')

loadEnvLocal()

async function ensureOwnerAdmin(
  client,
  { email, password, displayName, canReviewTemplates }
) {
  const { rows } = await client.query(
    'SELECT id FROM "User" WHERE email = $1',
    [email]
  )
  if (rows.length > 0) {
    console.log(`Admin user "${email}" already exists — skipping.`)
    return
  }

  const passwordHash = await bcrypt.hash(password, 10)
  const userId = crypto.randomUUID()
  // Better Auth reads credentials from Account (providerId 'credential',
  // accountId = user id), so the hash goes there, not on User.
  await client.query('BEGIN')
  try {
    await client.query(
      `INSERT INTO "User" (id, email, "displayName", role, "canReviewTemplates", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, now())`,
      [userId, email, displayName, 'Platform Admin', canReviewTemplates]
    )
    await client.query(
      `INSERT INTO "Account" (id, "accountId", "providerId", "userId", password, "updatedAt")
       VALUES ($1, $2, 'credential', $2, $3, now())`,
      [crypto.randomUUID(), userId, passwordHash]
    )
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  }
  console.log(`Created admin user "${email}" (${displayName})`)
}

async function main() {
  const [password, displayName] = process.argv.slice(2)
  if (!password || !displayName) {
    console.error('Usage: node scripts/seed-admin.js <password> "Display Name"')
    process.exit(1)
  }

  const email = process.env.DEFAULT_ADMIN_EMAIL
  const connectionString = process.env.DATABASE_URL
  if (!email || !connectionString) {
    console.error(
      'DEFAULT_ADMIN_EMAIL and DATABASE_URL must be set in .env.local'
    )
    process.exit(1)
  }

  const reviewerEmail = process.env.E2E_REVIEWER_EMAIL
  const reviewerPassword = process.env.E2E_REVIEWER_PASSWORD
  if (
    (reviewerEmail && !reviewerPassword) ||
    (!reviewerEmail && reviewerPassword)
  ) {
    console.error(
      'E2E_REVIEWER_EMAIL and E2E_REVIEWER_PASSWORD must be set together'
    )
    process.exit(1)
  }

  const client = new Client({ connectionString })
  await client.connect()

  try {
    await ensureOwnerAdmin(client, {
      email,
      password,
      displayName,
      canReviewTemplates: false
    })
    if (reviewerEmail) {
      await ensureOwnerAdmin(client, {
        email: reviewerEmail,
        password: reviewerPassword,
        displayName: 'E2E Reviewer',
        canReviewTemplates: true
      })
    }
  } finally {
    await client.end()
  }
}

main().catch((error) => {
  console.error('Failed to seed admin user:', error)
  process.exit(1)
})
