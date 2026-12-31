import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import {
  requestSignUp,
  SignUpError,
  SignUpForm,
  SignUpSent,
  type SignUpValues
} from '../sign-up-form'

const VALUES: SignUpValues = {
  displayName: 'Sam Carter',
  companyName: 'Carter Build Ltd',
  email: 'sam@carter.example',
  acceptTerms: true
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  })
}

describe('SignUpForm markup', () => {
  const html = renderToStaticMarkup(<SignUpForm />)

  it('labels each field and sets autocomplete hints', () => {
    expect(html).toContain('for="displayName"')
    expect(html).toContain('for="email"')
    expect(html).toContain('for="companyName"')
    expect(html).toContain('autoComplete="name"')
    expect(html).toContain('autoComplete="email"')
    expect(html).toContain('autoComplete="organization"')
  })

  it('marks the fields as required', () => {
    expect(html.match(/required=""/g)?.length).toBeGreaterThanOrEqual(3)
  })

  it('links the terms and privacy policy in new tabs', () => {
    expect(html).toContain('href="/terms"')
    expect(html).toContain('href="/privacy"')
    expect(html.match(/target="_blank"/g)?.length).toBe(2)
    expect(html.match(/rel="noopener noreferrer"/g)?.length).toBe(2)
  })

  it('shows the terms sentence and starts with the button enabled', () => {
    expect(html).toContain('I accept the')
    expect(html).toContain('privacy policy')
    expect(html).not.toContain('disabled=""')
    expect(html).toContain('Send me a link')
  })
})

describe('requestSignUp', () => {
  it('does not call the API unless the terms are accepted', async () => {
    const fetcher = vi.fn()
    const result = await requestSignUp(
      { ...VALUES, acceptTerms: false },
      fetcher as unknown as typeof fetch
    )

    expect(fetcher).not.toHaveBeenCalled()
    expect(result).toEqual({ ok: false, error: 'Accept the terms to sign up' })
  })

  it('posts the details as JSON', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(jsonResponse(200, { success: true }))
    await requestSignUp(VALUES, fetcher as unknown as typeof fetch)

    expect(fetcher).toHaveBeenCalledWith('/api/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(VALUES)
    })
  })

  it('treats every success the same, whatever the reply body', async () => {
    const plain = await requestSignUp(
      VALUES,
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse(200, { success: true })
        ) as unknown as typeof fetch
    )
    const other = await requestSignUp(
      VALUES,
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse(200, { success: true, existing: true })
        ) as unknown as typeof fetch
    )

    expect(plain).toEqual({ ok: true })
    expect(other).toEqual({ ok: true })
  })

  it('returns the server error message', async () => {
    const fetcher = vi.fn().mockResolvedValue(
      jsonResponse(429, {
        error: 'Too many sign-ups. Please try again later.'
      })
    )
    const result = await requestSignUp(
      VALUES,
      fetcher as unknown as typeof fetch
    )

    expect(result).toEqual({
      ok: false,
      error: 'Too many sign-ups. Please try again later.'
    })
  })

  it('falls back to a generic message on a 500 with no readable body', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(new Response('oops', { status: 500 }))
    const result = await requestSignUp(
      VALUES,
      fetcher as unknown as typeof fetch
    )

    expect(result).toEqual({
      ok: false,
      error: 'Sign-up is not working right now. Please try again later.'
    })
  })

  it('falls back to a generic message when the network fails', async () => {
    const fetcher = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    const result = await requestSignUp(
      VALUES,
      fetcher as unknown as typeof fetch
    )

    expect(result).toEqual({
      ok: false,
      error: 'Sign-up is not working right now. Please try again later.'
    })
  })
})

describe('sign-up messages', () => {
  it('shows the server error in an alert', () => {
    const html = renderToStaticMarkup(
      <SignUpError message='Sign-up is not working right now. Please try again later.' />
    )
    expect(html).toContain('role="alert"')
    expect(html).toContain('Sign-up is not working right now.')
  })

  it('gives the same check-your-email text for every address', () => {
    const first = renderToStaticMarkup(
      <SignUpSent email='sam@carter.example' />
    )
    const second = renderToStaticMarkup(
      <SignUpSent email='other@example.com' />
    )

    expect(first).toContain(
      'We have sent a link to sam@carter.example. Use it to set your password. It works for 7 days.'
    )
    expect(second.replace('other@example.com', 'sam@carter.example')).toBe(
      first
    )
  })
})
