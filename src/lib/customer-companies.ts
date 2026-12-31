import prisma from './prisma'

export const COMPANY_STATUSES = ['active', 'suspended'] as const
export type CompanyStatus = (typeof COMPANY_STATUSES)[number]

export const COMPANY_PLANS = ['trial', 'full'] as const
export type CompanyPlan = (typeof COMPANY_PLANS)[number]

export interface CustomerCompanyData {
  id: string
  name: string
  tenantId: string | null
  folderPath: string | null
  status: CompanyStatus
  plan: CompanyPlan
  createdAt: string
}

type PrismaCustomerCompany = {
  id: string
  name: string
  tenantId: string | null
  folderPath: string | null
  status: string
  plan: string
  createdAt: Date
}

function toCustomerCompanyData(
  company: PrismaCustomerCompany
): CustomerCompanyData {
  return {
    id: company.id,
    name: company.name,
    tenantId: company.tenantId,
    folderPath: company.folderPath ?? null,
    status: company.status === 'suspended' ? 'suspended' : 'active',
    // Anything unexpected gets the tighter limits
    plan: company.plan === 'full' ? 'full' : 'trial',
    createdAt: company.createdAt.toISOString()
  }
}

export async function createCustomerCompany({
  name,
  tenantId,
  folderPath
}: {
  name: string
  tenantId?: string
  folderPath?: string
}): Promise<CustomerCompanyData | null> {
  try {
    const company = await prisma.customerCompany.create({
      data: { name, tenantId, folderPath }
    })
    return toCustomerCompanyData(company)
  } catch (error) {
    console.error('Error creating customer company:', error)
    return null
  }
}

export async function getAllCustomerCompanies(): Promise<
  CustomerCompanyData[]
> {
  try {
    const companies = await prisma.customerCompany.findMany({
      orderBy: { name: 'asc' }
    })
    return companies.map(toCustomerCompanyData)
  } catch (error) {
    console.error('Error getting customer companies:', error)
    return []
  }
}

export async function getCustomerCompanyById(
  id: string
): Promise<CustomerCompanyData | null> {
  try {
    const company = await prisma.customerCompany.findUnique({ where: { id } })
    if (!company) return null
    return toCustomerCompanyData(company)
  } catch (error) {
    console.error('Error getting customer company:', error)
    return null
  }
}

export async function updateCustomerCompany(
  id: string,
  updates: { name?: string; status?: CompanyStatus; plan?: CompanyPlan }
): Promise<boolean> {
  try {
    await prisma.customerCompany.update({
      where: { id },
      data: {
        ...(updates.name !== undefined && { name: updates.name }),
        ...(updates.status !== undefined && { status: updates.status }),
        ...(updates.plan !== undefined && { plan: updates.plan })
      }
    })
    return true
  } catch (error) {
    console.error('Error updating customer company:', error)
    return false
  }
}

export async function deleteCustomerCompany(id: string): Promise<boolean> {
  try {
    await prisma.customerCompany.delete({ where: { id } })
    return true
  } catch (error) {
    console.error('Error deleting customer company:', error)
    return false
  }
}
