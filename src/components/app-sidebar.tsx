'use client'

import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileCheck,
  FilePlus2,
  FileText,
  FlaskConical,
  FolderOpen,
  Gauge,
  History,
  Settings,
  Users
} from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ComponentType } from 'react'

import { useRBAC } from '@/components/providers/rbac-provider'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import type { CompanyPermission } from '@/types/company-permissions'
import { CUSTOMER_ROLES } from '@/types/rbac'

export interface NavItem {
  name: string
  href: string
  icon: ComponentType<{ className?: string }>
  // Match only the exact path (used for dashboard/index routes)
  exact?: boolean
}

export interface NavGroup {
  id: string
  label: string
  items: NavItem[]
}

const OWNER_GROUPS: NavGroup[] = [
  {
    id: 'overview',
    label: '',
    items: [{ name: 'Dashboard', href: '/admin', icon: Gauge, exact: true }]
  },
  {
    id: 'organisation',
    label: 'Organisation',
    items: [
      { name: 'Companies', href: '/admin/companies', icon: Building2 },
      { name: 'Users', href: '/admin/users', icon: Users }
    ]
  },
  {
    id: 'documents',
    label: 'Documents',
    items: [
      { name: 'Templates', href: '/admin/templates', icon: FileText },
      { name: 'File library', href: '/documents', icon: FolderOpen },
      { name: 'AI test', href: '/admin/ai-test', icon: FlaskConical }
    ]
  },
  {
    id: 'compliance',
    label: 'Compliance',
    items: [
      { name: 'Completions', href: '/admin/completions', icon: CheckCircle2 },
      {
        name: 'Outstanding',
        href: '/admin/completions/outstanding',
        icon: AlertTriangle
      },
      {
        name: 'History',
        href: '/admin/completions/history',
        icon: History
      },
      { name: 'Assignments', href: '/admin/assignments', icon: ClipboardList },
      { name: 'Activity logs', href: '/admin/activity', icon: Clock }
    ]
  },
  {
    id: 'settings',
    label: 'Settings',
    items: [{ name: 'General', href: '/admin/settings', icon: Settings }]
  }
]

const OWN_DOCUMENTS_GROUP: NavGroup = {
  id: 'training',
  label: 'My training',
  items: [
    { name: 'My documents', href: '/customer/documents', icon: FileText },
    {
      name: 'Completed forms',
      href: '/customer/completions',
      icon: FileCheck
    }
  ]
}

export interface NavAccess {
  isAdmin: boolean
  isCustomer: boolean
  isCompanyAdmin: boolean
  can: (permission: CompanyPermission) => boolean
  /** Company an owner admin has open for support */
  workspaceName: string | null
}

// Company pages this person may open, in reading order
function companyItems({ can, isCompanyAdmin }: NavAccess): NavItem[] {
  const items: (NavItem & { show: boolean })[] = [
    {
      name: 'Risk assessments',
      href: '/customer/admin/risk-assessments',
      icon: ClipboardList,
      show: can('ra:edit')
    },
    {
      name: 'Team compliance',
      href: '/customer/admin/completions',
      icon: CheckCircle2,
      show: can('completions:view')
    },
    {
      name: 'Files',
      href: '/customer/files',
      icon: FolderOpen,
      show: can('files:view')
    },
    {
      name: 'Other templates',
      href: '/customer/admin/templates',
      icon: FilePlus2,
      show: isCompanyAdmin
    },
    {
      name: 'Users',
      href: '/customer/admin/users',
      icon: Users,
      show: can('users:manage')
    }
  ]
  return items.filter((item) => item.show).map(({ show: _, ...item }) => item)
}

/*
  Every destination is its own row with its own icon, so the sidebar reads as a
  column of icons when collapsed and as labelled rows when hovered. Groups only
  provide headings — they are not themselves navigable.
*/
export function buildNavGroups(access: NavAccess): NavGroup[] {
  const groups: NavGroup[] = []
  const items = companyItems(access)

  if (items.length > 0) {
    groups.push({
      id: 'company',
      label: access.workspaceName ?? 'Company',
      items
    })
  }
  if (access.isCustomer) groups.push(OWN_DOCUMENTS_GROUP)
  if (access.isAdmin) groups.push(...OWNER_GROUPS)

  return groups
}

export function useNavGroups(): NavGroup[] {
  const { isAdmin, isCompanyAdmin, can, hasRole, workspace } = useRBAC()
  return buildNavGroups({
    isAdmin,
    isCompanyAdmin,
    can,
    isCustomer: CUSTOMER_ROLES.some((role) => hasRole(role)),
    workspaceName: workspace?.name ?? null
  })
}

function matchesItem(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href
  return pathname === item.href || pathname.startsWith(item.href + '/')
}

/*
  Several items share a prefix (/admin/completions also prefixes
  /admin/completions/outstanding), so the active item is the longest match
  rather than the first.
*/
export function findActiveItem(groups: NavGroup[], pathname: string) {
  return groups
    .flatMap((group) => group.items)
    .filter((item) => matchesItem(pathname, item))
    .sort((a, b) => b.href.length - a.href.length)[0]
}

interface SidebarNavProps {
  // Labels are present in the DOM either way; expanded fades them in and the
  // tooltips out, so nothing reflows vertically as the panel widens.
  readonly expanded: boolean
  readonly onNavigate?: () => void
}

export function SidebarNav({ expanded, onNavigate }: SidebarNavProps) {
  const pathname = usePathname() ?? ''
  const groups = useNavGroups()
  const activeItem = findActiveItem(groups, pathname)

  return (
    <nav className='flex flex-col gap-2 p-2'>
      {groups.map((group) => (
        <div key={group.id} className='flex flex-col gap-0.5'>
          {group.label && (
            <p
              aria-hidden={!expanded}
              className={cn(
                'flex h-5 items-center overflow-hidden whitespace-nowrap px-2 font-mono text-xs font-medium uppercase tracking-wide text-muted-foreground transition-opacity duration-150',
                expanded ? 'opacity-100' : 'opacity-0'
              )}
            >
              {group.label}
            </p>
          )}

          {group.items.map((item) => {
            const Icon = item.icon
            const active = item.href === activeItem?.href

            const link = (
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-8 items-center gap-3 rounded-md px-[11px] transition-colors',
                  active
                    ? 'bg-sidebar-accent text-foreground'
                    : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-foreground'
                )}
              >
                <Icon className='h-[18px] w-[18px] shrink-0' />
                <span
                  className={cn(
                    'truncate whitespace-nowrap text-sm transition-opacity duration-150',
                    expanded ? 'opacity-100' : 'opacity-0'
                  )}
                >
                  {item.name}
                </span>
              </Link>
            )

            // Collapsed rows have no visible label, so they get a tooltip.
            if (expanded) return <div key={item.href}>{link}</div>

            return (
              <Tooltip key={item.href}>
                <TooltipTrigger asChild>{link}</TooltipTrigger>
                <TooltipContent side='right'>{item.name}</TooltipContent>
              </Tooltip>
            )
          })}
        </div>
      ))}
    </nav>
  )
}
