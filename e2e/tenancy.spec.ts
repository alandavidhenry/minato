import { test, expect } from '@playwright/test'

import { ADMIN_STATE } from './credentials'
import { openAs } from './sign-in'

// Folder names come from prisma/seed.ts
const OTHER_FOLDER = 'solentmanufacturing-seed'
const OWN_FOLDER = 'kestrelretailgroup-seed'
const RA = '/api/customer/admin/risk-assessments'

test('one company cannot reach another company’s records or files', async ({
  browser
}) => {
  // --- Solent has an assessment and a file ------------------------------
  const solent = (await openAs(browser, 'admin', 'solentmanufacturing')).request
  const created = await solent.post(RA, {
    data: { title: 'Private to Solent' }
  })
  expect(created.ok()).toBe(true)
  const { id } = await created.json()
  const folder = await solent.post('/api/folders/create', {
    data: { path: OTHER_FOLDER, name: `private-${Date.now()}` }
  })
  expect(folder.ok()).toBe(true)

  // --- Kestrel tries to reach them --------------------------------------
  const kestrel = (await openAs(browser, 'admin', 'kestrelretailgroup')).request
  const file = `${OTHER_FOLDER}/a.pdf`
  const refused: [string, number, Promise<{ status(): number }>][] = [
    ['read', 404, kestrel.get(`${RA}/${id}`)],
    ['PDF', 404, kestrel.get(`${RA}/${id}/pdf`)],
    ['delete', 404, kestrel.delete(`${RA}/${id}`)],
    ['questions', 404, kestrel.post(`${RA}/${id}/generate-questions`)],
    [
      'assign',
      400,
      kestrel.post('/api/customer/admin/assignments', {
        data: { templateId: id }
      })
    ],
    ['folder', 403, kestrel.get(`/api/folders?path=${OTHER_FOLDER}`)],
    ['root folder', 403, kestrel.get('/api/folders?path=')],
    [
      'parent path',
      403,
      kestrel.get(`/api/folders?path=${OWN_FOLDER}/../${OTHER_FOLDER}`)
    ],
    ['download', 403, kestrel.get(`/api/documents/download?name=${file}`)],
    ['share', 403, kestrel.get(`/api/documents/share?name=${file}`)],
    ['versions', 403, kestrel.get(`/api/documents/versions?baseName=${file}`)],
    ['delete file', 403, kestrel.delete(`/api/documents/delete?name=${file}`)],
    [
      'move out',
      403,
      kestrel.post('/api/documents/move', {
        data: { sourcePath: file, targetPath: OWN_FOLDER }
      })
    ],
    [
      'rename',
      403,
      kestrel.post('/api/documents/rename', {
        data: { path: file, newName: 'b' }
      })
    ],
    ['owner users', 403, kestrel.get('/api/admin/users')],
    ['owner workspace', 403, kestrel.post('/api/admin/workspace')]
  ]
  for (const [what, status, response] of refused) {
    expect((await response).status(), what).toBe(status)
  }

  expect(
    (await kestrel.get(`/api/folders?path=${OWN_FOLDER}`)).status(),
    'own folder'
  ).toBe(200)
  expect((await solent.get(`${RA}/${id}`)).status(), 'untouched').toBe(200)
})

test('a worker cannot use admin features of their own company', async ({
  browser
}) => {
  const worker = (await openAs(browser, 'worker2', 'kestrelretailgroup'))
    .request
  for (const path of [
    RA,
    '/api/customer/admin/users',
    '/api/customer/admin/completions',
    `/api/folders?path=${OWN_FOLDER}`
  ]) {
    expect((await worker.get(path)).status(), path).toBe(403)
  }
})

test('a company admin adds a kiosk worker', async ({ browser }) => {
  const name = `Kiosk Worker ${Date.now()}`
  const admin = await openAs(browser, 'admin', 'marlowecarehomes')
  await admin.goto('/customer/admin/users')
  await admin.getByRole('button', { name: 'Add user' }).click()
  const dialog = admin.getByRole('dialog')
  await dialog.getByLabel('Name', { exact: true }).fill(name)
  await dialog.locator('#user-manager').click()
  await admin.getByRole('option', { name: 'Marlowe Admin' }).click()
  await dialog.getByRole('button', { name: 'Add user' }).click()
  await expect(admin.getByRole('row', { name: new RegExp(name) })).toBeVisible()
})

test.describe('Owner admin', () => {
  test.use({ storageState: ADMIN_STATE })

  test('opens and closes a company’s workspace', async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('sidebar-mode', 'collapsed')
    })
    await page.goto('/admin/companies')
    await page.getByText('Marlowe Care Homes').click()
    await page.getByRole('button', { name: 'Open workspace' }).click()
    await expect(page.getByText(/Supporting/)).toContainText(
      'Marlowe Care Homes'
    )
    await page.goto('/customer/admin/users')
    await expect(page.getByText('Marlowe Admin').first()).toBeVisible()

    await page.getByRole('button', { name: 'Close workspace' }).click()
    await expect(page.getByText(/Supporting/)).toHaveCount(0)
    expect((await page.request.get('/api/customer/admin/users')).status()).toBe(
      403
    )
  })
})
