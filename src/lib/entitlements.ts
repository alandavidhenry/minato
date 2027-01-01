// What each plan includes. Billing does not exist yet: an owner admin sets the
// plan on the company page.
import type { CompanyPlan } from '@/lib/customer-companies'

export interface Entitlements {
  /** AI-drafted risk assessments a calendar month */
  aiDraftsPerMonth: number
  /** "Suggest questions" uses a calendar month */
  aiQuestionsPerMonth: number
  /** Library risk assessments the company may hold copies of; null = no limit */
  libraryCopies: number | null
}

const PLANS: Readonly<Record<CompanyPlan, Entitlements>> = {
  trial: { aiDraftsPerMonth: 5, aiQuestionsPerMonth: 20, libraryCopies: 10 },
  full: { aiDraftsPerMonth: 50, aiQuestionsPerMonth: 200, libraryCopies: null }
}

/** An unknown plan gets the smallest allowance, never the largest */
export function getEntitlements(plan: string | null | undefined): Entitlements {
  return plan === 'full' ? PLANS.full : PLANS.trial
}
