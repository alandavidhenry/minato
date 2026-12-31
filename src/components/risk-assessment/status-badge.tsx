import { Badge } from '@/components/ui/badge'
import type { RiskAssessmentStatus } from '@/lib/company-risk-assessments'

const LABELS: Record<RiskAssessmentStatus, string> = {
  draft: 'Draft',
  completed: 'Completed',
  changed: 'Changes not completed'
}

export function StatusBadge({
  status
}: {
  readonly status: RiskAssessmentStatus
}) {
  return (
    <Badge
      variant={status === 'completed' ? 'secondary' : 'outline'}
      className='text-xs'
    >
      {LABELS[status]}
    </Badge>
  )
}
