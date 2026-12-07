import { test as setup, expect, type Page } from '@playwright/test'

import {
  ADMIN_STATE,
  CUSTOMER_ADMIN_STATE,
  CUSTOMER_USER_STATE,
  REVIEWER_STATE,
  adminCredentials,
  customerAdminCredentials,
  customerUserCredentials,
  reviewerCredentials
} from './credentials'

async function signIn(
  page: Page,
  email: string,
  password: string,
  expectedUrl: RegExp
) {
  await page.goto('/auth/signin')
  const emailInput = page.getByLabel('Email')
  const passwordInput = page.getByLabel('Password', { exact: true })
  // The inputs are React-controlled: a fill that lands before hydration is
  // wiped when React hydrates. React attaches __reactProps to a DOM node once
  // it has hydrated, so wait for that before typing.
  await page.waitForFunction(
    () => {
      const el = document.getElementById('email')
      return (
        !!el && Object.keys(el).some((key) => key.startsWith('__reactProps'))
      )
    },
    undefined,
    { timeout: 15_000 }
  )
  await emailInput.fill(email)
  await passwordInput.fill(password)
  await expect(emailInput).toHaveValue(email)
  await expect(passwordInput).toHaveValue(password)
  await page.locator('form').getByRole('button', { name: 'Sign In' }).click()
  await page.waitForURL(expectedUrl, { timeout: 15_000 })
}

setup('authenticate as tenant admin', async ({ page }) => {
  await signIn(
    page,
    adminCredentials.email,
    adminCredentials.password,
    /\/admin$/
  )
  await expect(
    page.getByRole('heading', { name: 'Admin Dashboard' })
  ).toBeVisible()
  await page.context().storageState({ path: ADMIN_STATE })
})

setup('authenticate as template reviewer', async ({ page }) => {
  await signIn(
    page,
    reviewerCredentials.email,
    reviewerCredentials.password,
    /\/admin$/
  )
  await page.context().storageState({ path: REVIEWER_STATE })
})

setup('authenticate as customer admin', async ({ page }) => {
  await signIn(
    page,
    customerAdminCredentials.email,
    customerAdminCredentials.password,
    /\/customer\/admin\/completions$/
  )
  await page.context().storageState({ path: CUSTOMER_ADMIN_STATE })
})

setup('authenticate as customer user', async ({ page }) => {
  await signIn(
    page,
    customerUserCredentials.email,
    customerUserCredentials.password,
    /\/customer\/documents$/
  )
  await page.context().storageState({ path: CUSTOMER_USER_STATE })
})
