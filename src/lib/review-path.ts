// The page where someone can deal with a template that is due for review
export function getReviewPath(template: {
  id: string
  sourceType?: string
  ownerCompanyId: string | null
}): string {
  if (template.ownerCompanyId === null) return '/admin/templates'
  return template.sourceType === 'risk-assessment'
    ? `/customer/admin/risk-assessments/${template.id}`
    : '/customer/admin/templates'
}
