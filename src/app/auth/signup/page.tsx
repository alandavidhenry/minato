// src/app/auth/signup/page.tsx
import { notFound } from 'next/navigation'

import { isSignUpEnabled } from '@/lib/sign-up'

import { SignUpForm } from './sign-up-form'

export const dynamic = 'force-dynamic'

export default function SignUpPage() {
  if (!isSignUpEnabled()) notFound()

  return (
    <div className='flex min-h-screen flex-col items-center justify-center'>
      <SignUpForm />
    </div>
  )
}
