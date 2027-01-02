import { NextRequest, NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import { listTestModels } from '@/lib/ai-client'
import { parseBrief } from '@/lib/risk-assessment-draft'
import { generateRiskAssessment } from '@/lib/risk-assessment-generation'

// Drafting and checking take longer than an ordinary request
export const maxDuration = 300

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status })
}

// Which models can be tested now
export async function GET() {
  const access = await requireOwner()
  if (access.response) return access.response
  return NextResponse.json({ models: listTestModels() })
}

// Drafts and checks a risk assessment with the chosen models, so they can be
// compared. Nothing is saved, and no company's allowance is used.
export async function POST(request: NextRequest) {
  const access = await requireOwner()
  if (access.response) return access.response

  const body = await request.json().catch(() => null)
  const brief = parseBrief(body?.brief)
  if (!brief) return fail('Describe the activity to assess', 400)
  const { draftModel, reviewModel } = body
  const available = listTestModels()
  if (!available.includes(draftModel) || !available.includes(reviewModel)) {
    return fail('Choose two models that are set up', 400)
  }

  try {
    return NextResponse.json(
      await generateRiskAssessment(brief, null, {
        draft: draftModel,
        review: reviewModel
      })
    )
  } catch (error) {
    console.error('Error testing AI models:', error)
    // Owners need the real reason to fix a deployment
    return fail(
      error instanceof Error ? error.message : 'The draft could not be made',
      502
    )
  }
}
