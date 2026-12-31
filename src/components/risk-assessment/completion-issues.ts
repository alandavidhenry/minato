// Words for what stops a risk assessment being completed, and which field each
// one is fixed in
import type {
  RiskAssessmentContent,
  RiskCompletionIssue
} from '@/types/risk-assessment'

export interface IssueLink {
  label: string
  /** Element id in the editor */
  targetId: string
}

export function describeIssue(
  issue: RiskCompletionIssue,
  content: RiskAssessmentContent
): IssueLink {
  switch (issue.code) {
    case 'no-hazards':
      return { label: 'Add at least one hazard', targetId: 'ra-add-hazard' }
    case 'missing-company-name':
      return { label: 'Enter the company name', targetId: 'ra-company' }
    case 'missing-location':
      return { label: 'Enter the location', targetId: 'ra-location' }
    case 'missing-review-period':
      return { label: 'Set the review period', targetId: 'ra-review' }
    case 'review-date-past':
      return {
        label: 'The review date is in the past. Set a review period',
        targetId: 'ra-review'
      }
    default: {
      const number =
        content.hazards.findIndex((h) => h.id === issue.hazardId) + 1
      const prefix = `hazard-${issue.hazardId}`
      return issue.code === 'empty-hazard'
        ? {
            label: `Hazard ${number}: describe the hazard`,
            targetId: `${prefix}-hazard`
          }
        : {
            label: `Hazard ${number}: add the ${issue.rating} rating`,
            targetId: `${prefix}-${issue.rating}Rating-likelihood`
          }
    }
  }
}
