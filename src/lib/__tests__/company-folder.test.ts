import { describe, expect, it } from 'vitest'

import { buildCompanyFolderPath, SYSTEM_FOLDERS } from '../company-folder'

describe('buildCompanyFolderPath', () => {
  it('is readable and safe as one path segment', () => {
    expect(buildCompanyFolderPath("Bob's Roofing & Co.")).toMatch(
      /^bobs-roofing-co-[0-9a-f]{8}$/
    )
  })

  it('differs for two companies with the same name', () => {
    expect(buildCompanyFolderPath('Acme')).not.toBe(
      buildCompanyFolderPath('Acme')
    )
  })

  it('never lands on a system folder', () => {
    for (const folder of SYSTEM_FOLDERS) {
      expect(SYSTEM_FOLDERS.has(buildCompanyFolderPath(folder))).toBe(false)
    }
  })

  it('copes with names that have no letters or are very long', () => {
    expect(buildCompanyFolderPath('株式会社')).toMatch(/^company-/)
    expect(buildCompanyFolderPath('a'.repeat(500)).length).toBeLessThan(80)
  })
})
