import { NextResponse } from 'next/server'

import { checkEmailRequestLimits } from '@/lib/rate-limit'
import { isSignUpEnabled, parseSignUp, signUp } from '@/lib/sign-up'

// Public. Replies the same for new and existing addresses.
export async function POST(request: Request) {
  if (!isSignUpEnabled()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  try {
    const details = parseSignUp(await request.json().catch(() => null))
    if ('error' in details) {
      return NextResponse.json({ error: details.error }, { status: 400 })
    }
    if (!(await checkEmailRequestLimits(request, 'signup', details.email))) {
      return NextResponse.json(
        { error: 'Too many sign-ups. Please try again later.' },
        { status: 429 }
      )
    }

    await signUp(details)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error(
      'Sign-up error:',
      error instanceof Error ? error.message : 'unknown error'
    )
    return NextResponse.json(
      { error: 'Sign-up is not working right now. Please try again later.' },
      { status: 500 }
    )
  }
}
