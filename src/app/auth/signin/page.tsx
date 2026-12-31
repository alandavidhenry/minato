// src/app/auth/signin/page.tsx
import { isSignUpEnabled } from '@/lib/sign-up'

import { SignInForm } from './sign-in-form'

export const dynamic = 'force-dynamic'

export default function SignIn() {
  return <SignInForm signUpEnabled={isSignUpEnabled()} />
}
