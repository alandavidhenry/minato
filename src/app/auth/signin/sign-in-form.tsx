// src/app/auth/signin/sign-in-form.tsx
'use client'

import { useSearchParams } from 'next/navigation'
import { useState, Suspense } from 'react'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PasswordInput } from '@/components/ui/password-input'
import { signInWithEmail } from '@/lib/auth-client'
import { safeCallbackPath } from '@/lib/callback-path'

// Codes from the session guard. Anything else stays vague.
const BLOCKED_MESSAGES: Record<string, string> = {
  ACCOUNT_DEACTIVATED:
    'This account has been deactivated. Ask your company admin.',
  COMPANY_SUSPENDED: "This company's access is paused. Contact Minato."
}

function SignInContent({ signUpEnabled }: { readonly signUpEnabled: boolean }) {
  const searchParams = useSearchParams()
  const callbackUrl = safeCallbackPath(searchParams.get('callbackUrl'))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError('')

    try {
      const result = await signInWithEmail(email, password)

      if (result.error) {
        setError(
          result.error.status === 429
            ? 'Too many attempts. Wait a moment, then try again.'
            : (BLOCKED_MESSAGES[result.error.code ?? ''] ??
                'Invalid email or password')
        )
      } else {
        window.location.href = callbackUrl
      }
    } catch {
      setError('An error occurred during sign in')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className='w-full max-w-md space-y-8'>
      <Card>
        <CardHeader>
          <CardTitle>Sign in to Minato</CardTitle>
          <CardDescription>
            Enter your email and password to sign in
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSignIn} className='space-y-4'>
            <div className='space-y-2'>
              <Label htmlFor='email'>Email</Label>
              <Input
                id='email'
                type='email'
                placeholder='name@example.com'
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className='space-y-2'>
              <Label htmlFor='password'>Password</Label>
              <PasswordInput
                id='password'
                placeholder='••••••••'
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            {error && (
              <div
                role='alert'
                className='bg-destructive/10 p-3 rounded-md text-sm text-destructive'
              >
                {error}
              </div>
            )}
            <Button type='submit' className='w-full' disabled={isLoading}>
              {isLoading ? 'Signing in...' : 'Sign In'}
            </Button>
            <p className='text-center text-sm text-muted-foreground'>
              <a
                href='/auth/forgot-password'
                className='underline underline-offset-4 hover:text-primary'
              >
                Forgot your password?
              </a>
            </p>
            {signUpEnabled && (
              <p className='text-center text-sm text-muted-foreground'>
                New to Minato?{' '}
                <a
                  href='/auth/signup'
                  className='underline underline-offset-4 hover:text-primary'
                >
                  Create an account
                </a>
              </p>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

function SignInLoading() {
  return (
    <div className='w-full max-w-md space-y-8'>
      <Card>
        <CardHeader>
          <CardTitle>Sign in to Minato</CardTitle>
          <CardDescription>Loading sign-in...</CardDescription>
        </CardHeader>
        <CardContent>
          <div className='h-48 flex items-center justify-center'>
            <div className='h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent'></div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export function SignInForm({
  signUpEnabled
}: {
  readonly signUpEnabled: boolean
}) {
  return (
    <div className='flex min-h-screen flex-col items-center justify-center'>
      <Suspense fallback={<SignInLoading />}>
        <SignInContent signUpEnabled={signUpEnabled} />
      </Suspense>
    </div>
  )
}
