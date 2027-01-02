import { NextRequest, NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import { createTestRun, listTestRuns, parseTestRun } from '@/lib/ai-test-runs'

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status })
}

export async function GET() {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    return NextResponse.json({ runs: await listTestRuns() })
  } catch (error) {
    console.error('Error listing AI test runs:', error)
    return fail('Failed to load the saved runs', 500)
  }
}

// Keeps a run the test page has just made
export async function POST(request: NextRequest) {
  const access = await requireOwner()
  if (access.response) return access.response

  const body = await request.json().catch(() => null)
  const run = parseTestRun(body?.run)
  if (!run) return fail('That run cannot be saved', 400)

  try {
    return NextResponse.json(
      { run: await createTestRun(run, access.user.id) },
      { status: 201 }
    )
  } catch (error) {
    console.error('Error saving AI test run:', error)
    return fail('Failed to save the run', 500)
  }
}
