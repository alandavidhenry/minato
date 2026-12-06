// DEV ONLY: sets a known password on every user with an email so the local
// proof of concept can be signed into. Refuses to run in production.
//
// Usage: npx tsx --env-file=.env.local scripts/set-dev-passwords.ts
import { changePassword } from '../src/lib/user-database'
import prisma from '../src/lib/prisma'

const DEFAULT_PASSWORD = 'Password1'
const ADMIN_EMAIL = 'alandavidhenry@outlook.com'
const ADMIN_PASSWORD = 'Password123!'

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to set dev passwords in production.')
  }

  const users = await prisma.user.findMany({
    where: { email: { not: null } },
    select: { id: true, email: true }
  })

  let set = 0
  for (const user of users) {
    const password =
      user.email === ADMIN_EMAIL ? ADMIN_PASSWORD : DEFAULT_PASSWORD
    if (!(await changePassword(user.id, password))) {
      console.error(`Failed for user ${user.id}`)
      process.exitCode = 1
      continue
    }
    set++
  }

  const adminFound = users.some((u) => u.email === ADMIN_EMAIL)
  console.warn(`Set passwords for ${set} of ${users.length} users with email.`)
  if (!adminFound)
    console.warn('Note: the admin email was not found in the database.')
}

main()
  .catch((error) => {
    console.error('set-dev-passwords failed:', error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
