// src/app/auth/signup/sign-up-form.tsx
'use client'

import { useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const GENERIC_ERROR =
  'Sign-up is not working right now. Please try again later.'
const TERMS_ERROR = 'Accept the terms to sign up'

export interface SignUpValues {
  readonly displayName: string
  readonly companyName: string
  readonly email: string
  readonly acceptTerms: boolean
}

export type SignUpResult = { ok: true } | { ok: false; error: string }

/**
 * Posts the sign-up. Any success is the same result, whether or not the
 * address already has an account, so the form shows one message for both.
 */
export async function requestSignUp(
  values: SignUpValues,
  fetcher: typeof fetch = fetch
): Promise<SignUpResult> {
  if (!values.acceptTerms) return { ok: false, error: TERMS_ERROR }

  try {
    const res = await fetcher('/api/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values)
    })
    if (res.ok) return { ok: true }

    const body = (await res.json().catch(() => null)) as {
      error?: unknown
    } | null
    return {
      ok: false,
      error: typeof body?.error === 'string' ? body.error : GENERIC_ERROR
    }
  } catch {
    return { ok: false, error: GENERIC_ERROR }
  }
}

export function SignUpError({ message }: { readonly message: string }) {
  return (
    <div
      role='alert'
      className='bg-destructive/10 p-3 rounded-md text-sm text-destructive'
    >
      {message}
    </div>
  )
}

export function SignUpSent({ email }: { readonly email: string }) {
  return (
    <p className='text-sm text-muted-foreground'>
      {`We have sent a link to ${email}. Use it to set your password. It works for 7 days.`}
    </p>
  )
}

export function SignUpForm() {
  const [displayName, setDisplayName] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [email, setEmail] = useState('')
  const [acceptTerms, setAcceptTerms] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSending(true)
    setError('')

    const result = await requestSignUp({
      displayName,
      companyName,
      email,
      acceptTerms
    })
    if (result.ok) {
      setSentTo(email)
    } else {
      setError(result.error)
    }
    setIsSending(false)
  }

  return (
    <div className='w-full max-w-md space-y-8'>
      <Card>
        <CardHeader>
          <CardTitle>
            {sentTo ? 'Check your email' : 'Create your account'}
          </CardTitle>
          <CardDescription>
            {sentTo
              ? 'Your company account is almost ready'
              : 'Set up your company on Minato'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {sentTo ? (
            <SignUpSent email={sentTo} />
          ) : (
            <form onSubmit={handleSubmit} className='space-y-4'>
              <div className='space-y-2'>
                <Label htmlFor='displayName'>Your name</Label>
                <Input
                  id='displayName'
                  name='name'
                  autoComplete='name'
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                />
              </div>
              <div className='space-y-2'>
                <Label htmlFor='email'>Work email</Label>
                <Input
                  id='email'
                  name='email'
                  type='email'
                  autoComplete='email'
                  placeholder='name@example.com'
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className='space-y-2'>
                <Label htmlFor='companyName'>Company name</Label>
                <Input
                  id='companyName'
                  name='companyName'
                  autoComplete='organization'
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  required
                />
              </div>
              <div className='flex items-start gap-3'>
                <Checkbox
                  id='acceptTerms'
                  className='mt-0.5'
                  checked={acceptTerms}
                  onCheckedChange={(checked) =>
                    setAcceptTerms(checked === true)
                  }
                  required
                />
                <Label
                  htmlFor='acceptTerms'
                  className='font-normal leading-snug'
                >
                  I accept the{' '}
                  <a
                    href='/terms'
                    target='_blank'
                    rel='noopener noreferrer'
                    className='underline underline-offset-4 hover:text-primary'
                  >
                    terms
                  </a>{' '}
                  and have read the{' '}
                  <a
                    href='/privacy'
                    target='_blank'
                    rel='noopener noreferrer'
                    className='underline underline-offset-4 hover:text-primary'
                  >
                    privacy policy
                  </a>
                </Label>
              </div>
              {error && <SignUpError message={error} />}
              <Button type='submit' className='w-full' disabled={isSending}>
                {isSending ? 'Sending...' : 'Send me a link'}
              </Button>
              <p className='text-center text-sm text-muted-foreground'>
                <a
                  href='/auth/signin'
                  className='underline underline-offset-4 hover:text-primary'
                >
                  Back to sign in
                </a>
              </p>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
