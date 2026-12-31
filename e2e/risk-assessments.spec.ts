import { test, expect } from '@playwright/test'

import { openAs, PASSWORDS } from './sign-in'

// Bramwell Construction, so the Northgate specs keep their seeded counts
const COMPANY = 'bramwellconstruction'
const LIST = '/customer/admin/risk-assessments'

test('a risk assessment goes from blank page to signed record', async ({
  browser
}) => {
  test.setTimeout(90_000)
  const title = `Cutting kerbs ${Date.now()}`

  // --- A Supervisor writes and rates it, but cannot complete it ----------
  const supervisor = await openAs(browser, 'worker1', COMPANY)
  await supervisor.goto(LIST)
  await supervisor
    .getByRole('button', { name: 'New blank risk assessment' })
    .click()
  await supervisor.getByLabel('Activity or task').fill(title)
  await supervisor
    .getByRole('dialog')
    .getByRole('button', { name: /create|start/i })
    .click()
  await supervisor.waitForURL(/risk-assessments\/[a-z0-9]{20,}$/)
  const path = new URL(supervisor.url()).pathname

  await supervisor.getByLabel('Location').fill('North yard')
  await supervisor.getByRole('button', { name: 'Add hazard' }).click()
  await supervisor
    .getByLabel('Hazard and how harm can occur')
    .fill('Silica dust')
  await supervisor.getByLabel('Those at risk').fill('Operatives')
  await supervisor.getByLabel('Risk control measures').fill('Wet cutting')
  for (const select of await supervisor.locator('fieldset select').all()) {
    await select.selectOption('2')
  }
  await supervisor.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(supervisor.getByText('All changes saved')).toBeVisible()
  await expect(
    supervisor.getByRole('button', { name: 'Complete', exact: true })
  ).toHaveCount(0)

  // --- The company admin completes and assigns it ------------------------
  const admin = await openAs(browser, 'admin', COMPANY)
  await admin.goto(path)
  await admin.getByRole('button', { name: 'Complete', exact: true }).click()
  await admin
    .getByLabel('I confirm this assessment is suitable and sufficient')
    .check()
  await admin
    .getByRole('dialog')
    .getByRole('button', { name: 'Complete', exact: true })
    .click()
  await admin.getByRole('button', { name: 'Assign', exact: true }).click()
  await admin
    .getByRole('dialog')
    .getByRole('button', { name: 'Assign Template' })
    .click()
  await expect(
    admin.getByText('Risk assessment assigned', { exact: true }).first()
  ).toBeVisible()

  // --- A worker must read it before signing -----------------------------
  const worker = await openAs(browser, 'worker2', COMPANY)
  await worker.goto('/customer/documents')
  const card = worker.locator('div.rounded-lg.border.bg-card', {
    hasText: title
  })
  await card.getByRole('button').first().click()
  await worker.waitForURL(/\/complete$/)
  await expect(worker.getByText('Silica dust').first()).toBeVisible()
  await expect(worker.getByLabel('Full name')).toHaveCount(0)
  await worker.getByLabel('I have read this risk assessment').check()

  const name = worker.getByLabel('Full name')
  await name.fill((await name.getAttribute('placeholder')) ?? '')
  const canvas = worker.locator('canvas[aria-label="Signature"]')
  await canvas.scrollIntoViewIfNeeded()
  const box = await canvas.boundingBox()
  if (!box) throw new Error('Signature canvas not found')
  await worker.mouse.move(box.x + 20, box.y + 20)
  await worker.mouse.down()
  await worker.mouse.move(box.x + 90, box.y + 50, { steps: 5 })
  await worker.mouse.up()
  await worker.getByLabel('Confirm your password').fill(PASSWORDS.customer)
  await worker.getByRole('button', { name: 'Submit & Complete' }).click()
  await worker.waitForURL(/\/customer\/documents$/)
  await expect(card.getByText('Complete', { exact: true })).toBeVisible()

  // --- Workers cannot open the editor -----------------------------------
  expect((await worker.request.get(`/api${path}`)).status()).toBe(403)
})
