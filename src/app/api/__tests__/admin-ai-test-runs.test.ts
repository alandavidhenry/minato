import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { DELETE } from '../admin/ai-test/runs/[id]/route'
import { GET, POST } from '../admin/ai-test/runs/route'

const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  parse: vi.fn(),
  create: vi.fn(),
  list: vi.fn(),
  remove: vi.fn()
}))
vi.mock('@/lib/session', () => ({ getServerSession: mocks.session }))
vi.mock('@/lib/ai-test-runs', () => ({
  parseTestRun: mocks.parse,
  createTestRun: mocks.create,
  listTestRuns: mocks.list,
  deleteTestRun: mocks.remove
}))

const post = (body: unknown = { run: { title: 'Welding' } }) =>
  POST(
    new NextRequest('http://localhost/x', {
      method: 'POST',
      body: JSON.stringify(body)
    })
  )
const remove = () =>
  DELETE(new NextRequest('http://localhost/x', { method: 'DELETE' }), {
    params: Promise.resolve({ id: 'r1' })
  })

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  mocks.session.mockResolvedValue({
    user: { id: 'o1', roles: ['Platform Admin'] }
  })
  mocks.parse.mockReturnValue({ title: 'Welding' })
})

describe('/api/admin/ai-test/runs', () => {
  it('is for owner admins only', async () => {
    mocks.session.mockResolvedValue({
      user: { id: 'u1', roles: ['Customer Admin'], customerCompanyId: 'c1' }
    })
    expect((await GET()).status).toBe(403)
    expect((await post()).status).toBe(403)
    expect((await remove()).status).toBe(403)
    expect(mocks.create).not.toHaveBeenCalled()
    expect(mocks.remove).not.toHaveBeenCalled()
  })

  it('lists the saved runs', async () => {
    mocks.list.mockResolvedValue([{ id: 'r1' }])
    expect(await (await GET()).json()).toEqual({ runs: [{ id: 'r1' }] })
  })

  it('saves a run against the signed-in owner', async () => {
    mocks.create.mockResolvedValue({ id: 'r1' })
    const res = await post()
    expect(res.status).toBe(201)
    expect(await res.json()).toEqual({ run: { id: 'r1' } })
    expect(mocks.create).toHaveBeenCalledWith({ title: 'Welding' }, 'o1')
  })

  it('refuses a run that cannot be read', async () => {
    mocks.parse.mockReturnValue(null)
    expect((await post(null)).status).toBe(400)
    expect(mocks.create).not.toHaveBeenCalled()
  })

  it('deletes a run, or says it has gone', async () => {
    mocks.remove.mockResolvedValue(true)
    expect((await remove()).status).toBe(200)
    expect(mocks.remove).toHaveBeenCalledWith('r1')
    mocks.remove.mockResolvedValue(false)
    expect((await remove()).status).toBe(404)
  })

  it.each([
    ['list', () => GET(), () => mocks.list],
    ['save', () => post(), () => mocks.create],
    ['delete', remove, () => mocks.remove]
  ])('reports a failure to %s', async (_name, call, fn) => {
    fn().mockRejectedValue(new Error('down'))
    expect((await call()).status).toBe(500)
  })
})
