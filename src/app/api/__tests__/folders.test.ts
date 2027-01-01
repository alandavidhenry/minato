import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { GET as getAllFolders } from '../folders/all/route'
import { POST as createFolder } from '../folders/create/route'
import { GET as listFolder } from '../folders/route'

const { mockGetServerSession } = vi.hoisted(() => ({
  mockGetServerSession: vi.fn()
}))
vi.mock('@/lib/session', () => ({ getServerSession: mockGetServerSession }))
vi.mock('@/lib/customer-companies', () => ({
  getCustomerCompanyById: vi.fn()
}))

const { mockFileManager } = vi.hoisted(() => ({
  mockFileManager: { listContent: vi.fn(), createFolder: vi.fn() }
}))
vi.mock('@/lib/file-system', () => ({
  getFileManager: vi.fn(() => mockFileManager)
}))

const sessionWithRole = (role: string) => ({
  user: { id: 'user-1', name: 'Alice', roles: [role] }
})

const list = (query = '') =>
  listFolder(new NextRequest(`http://localhost/api/folders${query}`))

const all = () =>
  getAllFolders(new NextRequest('http://localhost/api/folders/all'))

const create = (body: unknown) =>
  createFolder(
    new NextRequest('http://localhost/api/folders/create', {
      method: 'POST',
      body: JSON.stringify(body)
    })
  )

function expectNoStorageCalls() {
  expect(mockFileManager.listContent).not.toHaveBeenCalled()
  expect(mockFileManager.createFolder).not.toHaveBeenCalled()
}

beforeEach(() => {
  vi.clearAllMocks()
  mockGetServerSession.mockResolvedValue(sessionWithRole('Platform Admin'))
  mockFileManager.listContent.mockResolvedValue([])
  mockFileManager.createFolder.mockResolvedValue({
    success: true,
    message: 'Folder created'
  })
})

describe.each([
  ['GET /api/folders', () => list('?path=acme')],
  ['GET /api/folders/all', () => all()],
  ['POST /api/folders/create', () => create({ name: 'new', path: 'acme' })]
])('%s', (_route, call) => {
  it('returns 401 when not logged in', async () => {
    mockGetServerSession.mockResolvedValue(null)
    expect((await call()).status).toBe(401)
    expectNoStorageCalls()
  })

  it.each(['Customer Admin', 'Customer User'])(
    'returns 403 for %s',
    async (role) => {
      mockGetServerSession.mockResolvedValue(sessionWithRole(role))
      const res = await call()
      expect(res.status).toBe(403)
      expect(await res.json()).toEqual({ error: 'Unauthorized.' })
      expectNoStorageCalls()
    }
  )

  it('returns 200 for staff', async () => {
    expect((await call()).status).toBe(200)
  })
})

describe('folder paths', () => {
  it('lists the root when no path is given', async () => {
    expect((await list()).status).toBe(200)
    expect(mockFileManager.listContent).toHaveBeenCalledWith('')
  })

  it.each([
    ['list', () => list('?path=acme/../other')],
    ['create path', () => create({ name: 'new', path: 'acme/../other' })],
    ['create name', () => create({ name: '../other', path: 'acme' })]
  ])('returns 403 for traversal in %s', async (_name, call) => {
    expect((await call()).status).toBe(403)
    expectNoStorageCalls()
  })

  it('returns 400 when the folder name is missing', async () => {
    expect((await create({ path: 'acme' })).status).toBe(400)
  })
})
