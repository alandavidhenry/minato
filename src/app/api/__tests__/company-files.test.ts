import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { DELETE as remove } from '../documents/delete/route'
import { GET as download } from '../documents/download/route'
import { POST as move } from '../documents/move/route'
import { POST as rename } from '../documents/rename/route'
import { GET as share } from '../documents/share/route'
import { GET as stats } from '../documents/stats/route'
import { POST as upload } from '../documents/upload/route'
import { GET as versions } from '../documents/versions/route'
import { GET as allFolders } from '../folders/all/route'
import { POST as createFolder } from '../folders/create/route'
import { GET as list } from '../folders/route'
import { POST as scan } from '../scan/upload/route'

const { session, storage, files } = vi.hoisted(() => {
  const session = vi.fn()
  const files = {
    listContent: vi.fn(),
    createFolder: vi.fn(),
    generateDownloadUrl: vi.fn(),
    deleteFile: vi.fn(),
    deleteFolder: vi.fn(),
    renameFile: vi.fn(),
    renameFolder: vi.fn(),
    moveFile: vi.fn(),
    moveFolder: vi.fn()
  }
  const storage = {
    exists: vi.fn(),
    uploadData: vi.fn(),
    sas: vi.fn(),
    versions: vi.fn(),
    listBlobsFlat: vi.fn()
  }
  return { session, storage, files }
})
vi.mock('@/lib/session', () => ({ getServerSession: session }))
vi.mock('@/lib/customer-companies', () => ({
  getCustomerCompanyById: vi.fn(async () => ({ folderPath: 'acme-1' }))
}))
vi.mock('@/lib/file-system', () => ({ getFileManager: () => files }))
vi.mock('@/lib/activity-logger', () => ({
  logActivity: vi.fn(),
  ActivityType: {}
}))
vi.mock('@/lib/storage', () => ({ generateSasToken: storage.sas }))
vi.mock('@/lib/list-blobs', () => ({ getDocumentVersions: storage.versions }))
vi.mock('@azure/storage-blob', () => ({
  BlobServiceClient: {
    fromConnectionString: () => ({
      getContainerClient: () => ({
        getBlockBlobClient: () => storage,
        listBlobsFlat: storage.listBlobsFlat
      })
    })
  }
}))

const signIn = (role: string, companyPermissions: string[] = []) =>
  session.mockResolvedValue({
    user: {
      id: 'u1',
      name: 'Ann',
      roles: [role],
      customerCompanyId: 'c1',
      companyPermissions
    }
  })

const request = (url: string, method = 'GET', body?: unknown) =>
  new NextRequest(new URL(url, 'http://localhost'), {
    method,
    body: body === undefined ? undefined : JSON.stringify(body)
  })
const post = (url: string, body: unknown) => request(url, 'POST', body)
const q = encodeURIComponent

const doDownload = (path: string) =>
  download(request(`/api/documents/download?name=${q(path)}`))
const doShare = (path: string) =>
  share(request(`/api/documents/share?name=${q(path)}`))
const doVersions = (path: string) =>
  versions(request(`/api/documents/versions?baseName=${q(path)}`))
const doList = (path: string) => list(request(`/api/folders?path=${q(path)}`))
const doCreate = (path: string, name = 'new') =>
  createFolder(post('/api/folders/create', { path, name }))
const doMove = (sourcePath: string, targetPath: string, isFolder = false) =>
  move(post('/api/documents/move', { sourcePath, targetPath, isFolder }))
const doRename = (path: string, newName = 'new', isFolder = false) =>
  rename(post('/api/documents/rename', { path, newName, isFolder }))
const doDelete = (items: unknown[]) =>
  remove(request('/api/documents/delete', 'DELETE', { items }))
const deleteFile = (path: string) =>
  doDelete([{ name: path, path: path.slice(0, path.lastIndexOf('/')) }])
const deleteFolder = (path: string) =>
  doDelete([{ name: path.split('/').pop(), path, isFolder: true }])
const doUpload = (fields: Record<string, string>, fileName = 'x.pdf') => {
  const form = new FormData()
  form.append('file', new File(['x'], fileName))
  for (const [key, value] of Object.entries(fields)) form.append(key, value)
  return upload(
    new NextRequest('http://localhost/api/documents/upload', {
      method: 'POST',
      body: form
    })
  )
}
const newVersion = (originalFileName: string) =>
  doUpload({ isNewVersion: 'true', originalFileName })

async function expectForbidden(res: Response) {
  expect(res.status).toBe(403)
  expect(await res.json()).toEqual({ error: 'Unauthorized.' })
  for (const mock of [...Object.values(files), ...Object.values(storage)]) {
    expect(mock).not.toHaveBeenCalled()
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  signIn('Customer Admin')
  for (const mock of Object.values(files)) {
    mock.mockResolvedValue({ success: true, message: 'ok' })
  }
  files.listContent.mockResolvedValue([])
  files.generateDownloadUrl.mockResolvedValue('https://x')
  storage.exists.mockResolvedValue(false)
  storage.sas.mockResolvedValue('https://x')
  storage.versions.mockResolvedValue([])
})

describe.each(['other-2', 'acme-10'])('another company: %s', (other) => {
  const theirs = `${other}/x.pdf`
  const mine = 'acme-1/x.pdf'

  it.each([
    ['download', () => doDownload(theirs)],
    ['share', () => doShare(theirs)],
    ['versions', () => doVersions(`${other}/x`)],
    ['list', () => doList(other)],
    ['create', () => doCreate(other)],
    ['upload', () => doUpload({ folderPath: other })],
    ['new version', () => newVersion(theirs)],
    ['move source', () => doMove(theirs, 'acme-1')],
    ['move target', () => doMove(mine, other)],
    ['move to full path', () => doMove(mine, theirs)],
    ['rename', () => doRename(theirs)],
    ['delete file', () => deleteFile(theirs)],
    ['delete folder', () => deleteFolder(`${other}/a`)],
    [
      'delete names',
      () =>
        remove(
          request('/api/documents/delete', 'DELETE', { names: [mine, theirs] })
        )
    ],
    [
      'delete query',
      () => remove(request(`/api/documents/delete?name=${q(theirs)}`, 'DELETE'))
    ]
  ])('returns 403 for %s', async (_name, call) => {
    await expectForbidden(await call())
  })
})

describe('the whole library', () => {
  it.each([
    ['stats', () => stats()],
    ['scan upload', () => scan(post('/api/scan/upload', {}))],
    ['the storage root', () => doList('')],
    ['a root upload', () => doUpload({})],
    ['a root folder', () => doCreate('')],
    ['a move to the root', () => doMove('acme-1/x.pdf', '')]
  ])('is closed to a company admin: %s', async (_name, call) => {
    await expectForbidden(await call())
  })

  it('gives folders/all only the company folder', async () => {
    files.listContent.mockImplementation(async (path: string) =>
      path === 'acme-1'
        ? ['Reports', 'Completed Forms'].map((name) => ({
            name,
            fullPath: `acme-1/${name}`,
            isFolder: true
          }))
        : []
    )
    const { contents } = await (await allFolders(request('/x'))).json()
    expect(contents).toEqual([
      {
        name: 'Files',
        path: '',
        fullPath: 'acme-1',
        isFolder: true,
        children: [expect.objectContaining({ name: 'Reports' })]
      }
    ])
    for (const [path] of files.listContent.mock.calls) {
      expect(path).toMatch(/^acme-1(\/|$)/)
    }
  })
})

describe('inside the company folder', () => {
  it.each([
    ['download', () => doDownload('acme-1/x.pdf')],
    ['share', () => doShare('acme-1/x.pdf')],
    ['versions', () => doVersions('acme-1/x')],
    ['list', () => doList('acme-1')],
    ['create', () => doCreate('acme-1')],
    ['upload', () => doUpload({ folderPath: 'acme-1' })],
    ['new version', () => newVersion('acme-1/x.pdf')],
    ['move', () => doMove('acme-1/x.pdf', 'acme-1/a')],
    ['move to the company folder', () => doMove('acme-1/a', 'acme-1', true)],
    ['rename', () => doRename('acme-1/x.pdf')],
    ['delete file', () => deleteFile('acme-1/x.pdf')],
    ['delete folder', () => deleteFolder('acme-1/a')]
  ])('allows %s', async (_name, call) => {
    expect((await call()).status).toBe(200)
  })

  it('stores a new version beside the original', async () => {
    const body = await (await newVersion('acme-1/a/x.pdf')).json()
    expect(body.fileName).toMatch(/^acme-1\/a\/x_v_.+\.pdf$/)
  })

  it.each([
    ['versions of the folder name', () => doVersions('acme-1')],
    ['rename of the folder', () => doRename('acme-1', 'z', true)],
    ['move of the folder', () => doMove('acme-1', 'acme-1/a', true)],
    ['delete of the folder', () => deleteFolder('acme-1')],
    ['delete of the folder marker', () => deleteFile('acme-1/.folder')],
    ['a path with a leading slash', () => doDownload('/acme-1/x.pdf')]
  ])('refuses %s', async (_name, call) => {
    await expectForbidden(await call())
  })
})

describe('signed records', () => {
  const folder = 'acme-1/Completed Forms'
  const record = `${folder}/x.pdf`

  it.each([
    ['download', () => doDownload(record)],
    ['share', () => doShare(record)],
    ['versions', () => doVersions(`${folder}/x`)],
    ['list', () => doList(folder)]
  ])('can be read: %s', async (_name, call) => {
    expect((await call()).status).toBe(200)
  })

  it.each([
    ['delete', () => deleteFile(record)],
    ['delete the folder', () => deleteFolder(folder)],
    ['move out', () => doMove(record, 'acme-1')],
    ['move in', () => doMove('acme-1/x.pdf', folder)],
    ['move the folder', () => doMove(folder, 'acme-1/a', true)],
    ['rename', () => doRename(record)],
    ['rename the folder', () => doRename(folder, 'z', true)],
    ['rename into it', () => doRename('acme-1/a', 'Completed Forms', true)],
    ['upload', () => doUpload({ folderPath: folder })],
    ['overwrite', () => newVersion(record)],
    ['create inside', () => doCreate(folder)],
    ['create it', () => doCreate('acme-1', 'Completed Forms')]
  ])('cannot be changed: %s', async (_name, call) => {
    await expectForbidden(await call())
  })
})

describe('a user who may only view files', () => {
  beforeEach(() => signIn('Customer User', ['files:view']))

  it.each([
    ['download', () => doDownload('acme-1/x.pdf')],
    ['versions', () => doVersions('acme-1/x')],
    ['list', () => doList('acme-1')],
    ['folders', () => allFolders(request('/x'))]
  ])('can %s', async (_name, call) => {
    expect((await call()).status).toBe(200)
  })

  it.each([
    ['share', () => doShare('acme-1/x.pdf')],
    ['create', () => doCreate('acme-1')],
    ['upload', () => doUpload({ folderPath: 'acme-1' })],
    ['move', () => doMove('acme-1/x.pdf', 'acme-1/a')],
    ['rename', () => doRename('acme-1/x.pdf')],
    ['delete', () => deleteFile('acme-1/x.pdf')]
  ])('cannot %s', async (_name, call) => {
    await expectForbidden(await call())
  })
})
