// src/app/terms/page.tsx
import { PageHeader } from '@/components/page-header'

import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Terms of Service — Minato'
}

export default function TermsOfService() {
  return (
    <div className='max-w-3xl mx-auto space-y-8 py-8'>
      <PageHeader
        title='Terms of Service'
        description='Last updated: December 2026'
      />

      <div
        role='note'
        className='rounded-md border border-destructive/50 bg-destructive/10 p-4 text-sm font-medium text-destructive'
      >
        Draft. These terms have not been reviewed by a solicitor and are not
        final.
      </div>

      <section className='space-y-3'>
        <h2 className='text-xl font-semibold'>1. Who we are</h2>
        <p className='text-muted-foreground'>
          Minato is a document management service for health and safety work. It
          is run by [to be added: legal name of the operator], company number
          [to be added], registered address [to be added].
        </p>
        <p className='text-muted-foreground'>
          These terms apply to you when you use Minato, whether you sign up for
          your company or your company&apos;s admin has added you.
        </p>
      </section>

      <section className='space-y-3'>
        <h2 className='text-xl font-semibold'>
          2. Your account and your company&apos;s admin
        </h2>
        <ul className='list-disc list-inside space-y-1 text-muted-foreground'>
          <li>
            When you sign up, you create an account for a company and become its
            first Customer Admin. You set your password using the link we email
            to you. The link works for 7 days.
          </li>
          <li>Sign-ups that are not finished within 7 days are deleted.</li>
          <li>
            A company admin can add and remove staff, assign documents and see
            their completions. Your company is responsible for its admins'
            decisions about its staff.
          </li>
          <li>
            Give accurate details and keep your sign-in private. Tell your
            company admin or us if you think someone else has used your account.
          </li>
        </ul>
      </section>

      <section className='space-y-3'>
        <h2 className='text-xl font-semibold'>3. What the service does</h2>
        <p className='text-muted-foreground'>
          Minato lets a company store its health and safety documents, assign
          them to staff, record their sign-off, and draft risk assessments with
          AI. Signed completions are kept with an audit trail.
        </p>
        <p className='text-muted-foreground'>
          Service levels and availability: [to be added].
        </p>
      </section>

      <section className='space-y-3'>
        <h2 className='text-xl font-semibold'>4. Risk assessments and AI</h2>
        <ul className='list-disc list-inside space-y-1 text-muted-foreground'>
          <li>
            AI drafts can be wrong or incomplete. Do not rely on a draft without
            checking it.
          </li>
          <li>
            A competent person must check, rate and approve every risk
            assessment before it is used.
          </li>
          <li>
            You stay responsible for health and safety in your workplace. Minato
            does not take that responsibility from you.
          </li>
          <li>
            Minato does not replace professional advice. Get advice where a risk
            is serious or you are unsure.
          </li>
        </ul>
      </section>

      <section className='space-y-3'>
        <h2 className='text-xl font-semibold'>5. Your data stays yours</h2>
        <p className='text-muted-foreground'>
          You keep ownership of the documents and data your company puts into
          Minato. We use it to provide the service to your company, as set out
          in our privacy policy. One company&apos;s risk assessments are never
          used for another company.
        </p>
        <p className='text-muted-foreground'>
          Please do not type names or health details into AI drafting.
        </p>
      </section>

      <section className='space-y-3'>
        <h2 className='text-xl font-semibold'>6. Fair use and plan limits</h2>
        <ul className='list-disc list-inside space-y-1 text-muted-foreground'>
          <li>Use Minato for your own company's health and safety work.</li>
          <li>
            Do not try to break, overload or misuse the service, or to reach
            another company's data.
          </li>
          <li>
            Each plan has limits, including how many AI drafts a company can
            make: [to be added].
          </li>
          <li>Pricing: [to be added].</li>
        </ul>
      </section>

      <section className='space-y-3'>
        <h2 className='text-xl font-semibold'>7. Suspension and ending</h2>
        <p className='text-muted-foreground'>
          We may pause a company's access if it breaks these terms. Your company
          can stop using Minato at any time. Notice periods, and what happens to
          records when an account ends: [to be added].
        </p>
      </section>

      <section className='space-y-3'>
        <h2 className='text-xl font-semibold'>8. Changes</h2>
        <p className='text-muted-foreground'>
          We may change these terms. How we tell you about changes and how much
          notice you get: [to be added].
        </p>
      </section>

      <section className='space-y-3'>
        <h2 className='text-xl font-semibold'>9. Governing law</h2>
        <p className='text-muted-foreground'>[to be added]</p>
      </section>

      <section className='space-y-3'>
        <h2 className='text-xl font-semibold'>10. Contact</h2>
        <p className='text-muted-foreground'>
          For questions about these terms, contact your company admin or [to be
          added: contact email].
        </p>
      </section>
    </div>
  )
}
