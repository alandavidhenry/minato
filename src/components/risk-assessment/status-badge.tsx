import { Badge } from '@/components/ui/badge'
import type { RiskAssessmentStatus } from '@/lib/company-risk-assessments'

const LABELS: Record<RiskAssessmentStatus, string> = {
  draft: 'Draft',
  completed: 'Completed',
  changed: 'Changes not completed'
}

export function StatusBadge({
  status,
  awaitingApproval = false
}: {
  readonly status: RiskAssessmentStatus
  readonly awaitingApproval?: boolean
}) {
  if (awaitingApproval) {
    return (
      <Badge variant='warning' className='text-xs'>
        Waiting for approval
      </Badge>
    )
  }
  return (
    <Badge
      variant={status === 'completed' ? 'secondary' : 'outline'}
      className='text-xs'
    >
      {LABELS[status]}
    </Badge>
  )
}
