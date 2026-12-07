import { test, expect, type Page } from '@playwright/test'

import { ADMIN_STATE, REVIEWER_STATE } from './credentials'

test.use({ storageState: ADMIN_STATE })

// Tenant-library templates need a reviewer who is not the requester to approve
// the creation and every new version. The admin requests; the seeded reviewer
// (a second Tenant Admin with canReviewTemplates) approves.
const REVIEWER_NAME = 'E2E Reviewer'

async function findTemplateRow(page: Page, title: string) {
  await page.goto('/admin/templates')
  await page.getByPlaceholder('Search templates...').fill(title)
  await page.getByRole('button', { name: /General/ }).click()
  return page.getByRole('row', { name: new RegExp(title) })
}

async function pickReviewer(page: Page, triggerId: string) {
  await page.locator(`#${triggerId}`).click()
  await page.getByRole('menuitemcheckbox', { name: REVIEWER_NAME }).click()
  // Close the menu (Escape only closes the menu, not the dialog behind it)
  await page.keyboard.press('Escape')
  await expect(
    page.getByRole('menuitemcheckbox', { name: REVIEWER_NAME })
  ).not.toBeVisible()
}

test.describe('Template creation and versioning', () => {
  test('creates a form-based template and publishes a new version', async ({
    page,
    browser
  }) => {
    const title = `E2E Template ${Date.now()}`

    await page.goto('/admin/templates')

    // --- Create (admin requests, reviewer approves) ---------------------
    await page.getByRole('button', { name: 'New Template' }).click()
    await expect(
      page.getByRole('heading', { name: 'Create Document Template' })
    ).toBeVisible()

    await page.getByLabel('Title').fill(title)
    await pickReviewer(page, 'template-reviewers')
    // Category defaults to "General" and document type to "Build a form
    // online" — both are fine for this test, no need to change either.
    await page.getByRole('button', { name: 'Create Template' }).click()

    await expect(
      page.getByRole('heading', { name: 'Create Document Template' })
    ).not.toBeVisible()
    // Creating a template opens its Edit dialog; close it so the list is clickable
    await expect(
      page.getByRole('heading', { name: 'Edit Template' })
    ).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(
      page.getByRole('heading', { name: 'Edit Template' })
    ).not.toBeVisible()

    let row = await findTemplateRow(page, title)
    await expect(row).toBeVisible()
    await expect(row.getByText('Pending review')).toBeVisible()
    await expect(row.getByText(/^v\d+$/)).not.toBeVisible()

    const reviewerContext = await browser.newContext({
      storageState: REVIEWER_STATE,
      baseURL: test.info().project.use.baseURL
    })
    try {
      const reviewerPage = await reviewerContext.newPage()
      let reviewerRow = await findTemplateRow(reviewerPage, title)
      await reviewerRow.getByTitle('Approve (selected reviewers only)').click()
      await expect(reviewerRow.getByText('Pending review')).not.toBeVisible()

      // --- Publish a new version (admin requests, reviewer approves) ---
      row = await findTemplateRow(page, title)
      await expect(row.getByText('Pending review')).not.toBeVisible()
      await row.getByTitle('Publish new version').click()
      await expect(
        page.getByRole('heading', { name: 'Submit New Version for Review' })
      ).toBeVisible()

      await page
        .getByLabel('Reason for change')
        .fill('E2E test: confirming version publish works end to end')
      await pickReviewer(page, 'publish-reviewers')
      await page
        .getByRole('button', { name: 'Submit for review', exact: true })
        .click()

      await expect(
        page.getByRole('heading', { name: 'Submit New Version for Review' })
      ).not.toBeVisible()

      reviewerRow = await findTemplateRow(reviewerPage, title)
      await reviewerRow.getByTitle('Approve (selected reviewers only)').click()
      await expect(reviewerRow.getByText('Pending review')).not.toBeVisible()
    } finally {
      await reviewerContext.close()
    }

    row = await findTemplateRow(page, title)
    await expect(row.getByText('v2')).toBeVisible()
  })
})
