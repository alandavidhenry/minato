import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { POST } from '../scan/upload/route'

const { mockGetServerSession } = vi.hoisted(() => ({
  mockGetServerSession: vi.fn()
}))
vi.mock('@/lib/session', () => ({ getServerSession: mockGetServerSession }))
vi.mock('@/lib/customer-companies', () => ({
  getCustomerCompanyById: vi.fn()
}))

const { mockUploadData, mockGetBlockBlobClient } = vi.hoisted(() => {
  const mockUploadData = vi.fn()
  return {
    mockUploadData,
    mockGetBlockBlobClient: vi.fn(() => ({ uploadData: mockUploadData }))
  }
})
vi.mock('@azure/storage-blob', () => ({
  BlobServiceClient: {
    fromConnectionString: vi.fn(() => ({
      getContainerClient: vi.fn(() => ({
        getBlockBlobClient: mockGetBlockBlobClient
      }))
    }))
  }
}))

const sessionWithRole = (role: string) => ({
  user: { id: 'user-1', name: 'Alice', roles: [role] }
})

function scan(name = 'page.png') {
  const formData = new FormData()
  formData.append('file', new File(['img'], name, { type: 'image/png' }))
  return POST(
    new NextRequest('http://localhost/api/scan/upload', {
      method: 'POST',
      body: formData
    })
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  mockGetServerSession.mockResolvedValue(sessionWithRole('Platform Admin'))
})

describe('POST /api/scan/upload', () => {
  it('returns 401 when not logged in', async () => {
    mockGetServerSession.mockResolvedValue(null)
    expect((await scan()).status).toBe(401)
    expect(mockGetBlockBlobClient).not.toHaveBeenCalled()
  })

  it.each(['Customer Admin', 'Customer User'])(
    'returns 403 for %s',
    async (role) => {
      mockGetServerSession.mockResolvedValue(sessionWithRole(role))
      const res = await scan()
      expect(res.status).toBe(403)
      expect(await res.json()).toEqual({ error: 'Unauthorized.' })
      expect(mockGetBlockBlobClient).not.toHaveBeenCalled()
      expect(mockUploadData).not.toHaveBeenCalled()
    }
  )

  it('returns 403 for a traversal file name', async () => {
    expect((await scan('acme/../other/x.png')).status).toBe(403)
    expect(mockGetBlockBlobClient).not.toHaveBeenCalled()
  })

  it('uploads an image for staff', async () => {
    const res = await scan()
    expect(res.status).toBe(200)
    expect((await res.json()).fileName).toMatch(/^scanned_.*_page\.png$/)
    expect(mockUploadData).toHaveBeenCalled()
  })
})
