import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { GET, POST } from '../admin/ai-test/route'

const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  models: vi.fn(),
  generate: vi.fn()
}))
vi.mock('@/lib/session', () => ({ getServerSession: mocks.session }))
vi.mock('@/lib/ai-client', () => ({ listTestModels: mocks.models }))
vi.mock('@/lib/risk-assessment-generation', () => ({
  generateRiskAssessment: mocks.generate
}))
vi.mock('@/lib/prisma', () => ({ default: {} }))

const BODY = {
  brief: { activity: 'Welding' },
  draftModel: 'local',
  reviewModel: 'gpt-6-luna'
}
const post = (body: unknown = BODY) =>
  POST(
    new NextRequest('http://localhost/x', {
      method: 'POST',
      body: JSON.stringify(body)
    })
  )

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  mocks.session.mockResolvedValue({
    user: { id: 'o1', roles: ['Platform Admin'] }
  })
  mocks.models.mockReturnValue(['local', 'gpt-6-luna'])
})

describe('/api/admin/ai-test', () => {
  it('is for owner admins only', async () => {
    mocks.session.mockResolvedValue({
      user: { id: 'u1', roles: ['Customer Admin'], customerCompanyId: 'c1' }
    })
    expect((await GET()).status).toBe(403)
    expect((await post()).status).toBe(403)
    expect(mocks.generate).not.toHaveBeenCalled()
  })

  it('lists the models that are set up', async () => {
    expect(await (await GET()).json()).toEqual({
      models: ['local', 'gpt-6-luna']
    })
  })

  it('uses the chosen models and no company', async () => {
    mocks.generate.mockResolvedValue({ title: 'Welding' })
    expect(await (await post()).json()).toEqual({ title: 'Welding' })
    expect(mocks.generate).toHaveBeenCalledWith(
      expect.objectContaining({ activity: 'Welding' }),
      null,
      { draft: 'local', review: 'gpt-6-luna' }
    )
  })

  it.each([
    null,
    { ...BODY, brief: {} },
    { ...BODY, draftModel: 'claude-sonnet-5-6' },
    { ...BODY, reviewModel: undefined }
  ])('refuses %j', async (body) => {
    expect((await post(body)).status).toBe(400)
    expect(mocks.generate).not.toHaveBeenCalled()
  })

  it('shows owners the real reason for a failure', async () => {
    mocks.generate.mockRejectedValue(new Error('Deployment not found'))
    const res = await post()
    expect(res.status).toBe(502)
    expect((await res.json()).error).toBe('Deployment not found')
  })
})
