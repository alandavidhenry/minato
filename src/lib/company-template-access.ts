// Which of its company's templates someone may act on by id
import { getDocumentTemplateById } from '@/lib/document-templates'
import type { DocumentTemplateData } from '@/lib/document-templates'

import type { CompanyAccess } from './access'

/**
 * The template, or null when it is another company's (or the library's), or a
 * risk assessment: those have their own routes. Callers must require 'admin'.
 */
export async function getCompanyTemplate(
  id: string,
  access: Pick<CompanyAccess, 'companyId'>
): Promise<DocumentTemplateData | null> {
  const template = await getDocumentTemplateById(id)
  if (!template || template.ownerCompanyId !== access.companyId) return null
  return template.sourceType === 'risk-assessment' ? null : template
}

/**
 * The template someone may assign, or null. Company admins may assign any of
 * their company's templates, others its risk assessments only. Whether a risk
 * assessment is ready is getAssignmentBlock's job.
 */
export async function getAssignableTemplate(
  id: string,
  access: Pick<CompanyAccess, 'companyId' | 'isCompanyAdmin'>
): Promise<DocumentTemplateData | null> {
  const template = await getDocumentTemplateById(id)
  if (!template || template.ownerCompanyId !== access.companyId) return null
  if (!access.isCompanyAdmin && template.sourceType !== 'risk-assessment') {
    return null
  }
  return template
}
