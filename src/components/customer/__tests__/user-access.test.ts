import { describe, expect, it } from 'vitest'

import {
  applyLevel,
  buildUserPatch,
  levelName,
  togglePermission
} from '../user-access'

const USER = {
  id: 'u1',
  displayName: 'Sam',
  email: 'sam@co.com',
  role: 'Customer User',
  jobRole: null,
  lineManagerId: null,
  companyPermissions: ['files:view'],
  deactivatedAt: null,
  invitePending: false
}

const FORM = {
  displayName: 'Sam',
  email: 'sam@co.com',
  jobRole: '',
  lineManagerId: '',
  role: 'Customer User',
  companyPermissions: ['files:view' as const]
}

describe('user access', () => {
  it('names the level', () => {
    expect(levelName('Customer Admin', [])).toBe('Company admin')
    expect(levelName('Customer User', [])).toBe('Worker')
    expect(levelName('Customer User', ['files:view'])).toBe('Custom')
    expect(applyLevel('Company admin').role).toBe('Customer Admin')
  })

  it('adds implied ticks and removes dependent ones', () => {
    expect(togglePermission([], 'files:manage', true)).toEqual([
      'files:view',
      'files:manage'
    ])
    expect(
      togglePermission(['files:view', 'files:manage'], 'files:view', false)
    ).toEqual([])
  })

  it('sends only what changed', () => {
    expect(buildUserPatch(USER, FORM)).toEqual({})
    expect(buildUserPatch(USER, { ...FORM, jobRole: 'Driver' })).toEqual({
      jobRole: 'Driver'
    })
  })
})
