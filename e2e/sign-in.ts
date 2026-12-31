import type { Browser, Page } from '@playwright/test'

const PASSWORD = process.env.E2E_CUSTOMER_PASSWORD ?? 'Password123!'

/** A page signed in as a seeded person, e.g. ('admin', 'bramwellconstruction') */
export async function openAs(
  browser: Browser,
  person: 'admin' | 'worker1' | 'worker2',
  company: string
): Promise<Page> {
  const context = await browser.newContext({
    storageState: { cookies: [], origins: [] }
  })
  const page = await context.newPage()
  await page.addInitScript(() => {
    window.localStorage.setItem('sidebar-mode', 'collapsed')
  })
  const res = await page.request.post('/api/auth/sign-in/email', {
    data: { email: `${person}@${company}.example.com`, password: PASSWORD }
  })
  if (!res.ok()) throw new Error(`Sign-in failed: ${res.status()}`)
  return page
}

export const PASSWORDS = { customer: PASSWORD }
