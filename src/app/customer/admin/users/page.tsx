'use client'

import { MoreHorizontal, Plus, Search } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { levelName } from '@/components/customer/user-access'
import { UserDeactivateDialog } from '@/components/customer/user-deactivate-dialog'
import { UserFormDialog } from '@/components/customer/user-form-dialog'
import { PageHeader } from '@/components/page-header'
import { useRBAC } from '@/components/providers/rbac-provider'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DataTable } from '@/components/ui/data-table/data-table'
import type { dataTableFeatures } from '@/components/ui/data-table/table-features'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { toast } from '@/components/ui/use-toast'
import { checkUserChange, type UserActor } from '@/lib/company-user-rules'
import type { CompanyUser } from '@/lib/company-users'
import { COMPANY_PERMISSIONS } from '@/types/company-permissions'

import type { ColumnDef } from '@tanstack/react-table'

const API = '/api/customer/admin/users'

function statusOf(user: CompanyUser) {
  if (user.deactivatedAt) {
    return { label: 'Deactivated', variant: 'secondary' as const }
  }
  if (user.invitePending) {
    return { label: 'Invited', variant: 'warning' as const }
  }
  return { label: 'Active', variant: 'success' as const }
}

export default function CompanyUsersPage() {
  const { user: me, isCompanyAdmin, can } = useRBAC()
  const [users, setUsers] = useState<CompanyUser[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [search, setSearch] = useState('')
  const [showDeactivated, setShowDeactivated] = useState(false)
  // undefined = closed, null = adding
  const [editing, setEditing] = useState<CompanyUser | null | undefined>()
  const [deactivating, setDeactivating] = useState<CompanyUser | null>(null)
  const [isBusy, setIsBusy] = useState(false)

  const actor: UserActor = {
    id: me?.id ?? '',
    isCompanyAdmin,
    permissions: COMPANY_PERMISSIONS.filter(can)
  }

  const loadUsers = useCallback(async () => {
    try {
      const res = await fetch(`${API}?includeDeactivated=1`)
      if (!res.ok) throw new Error('Failed to load users')
      setUsers((await res.json()).users)
      setLoadError('')
    } catch {
      setLoadError('Could not load users. Refresh the page to try again.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadUsers()
  }, [loadUsers])

  async function send(path: string, init: RequestInit, message: string) {
    setIsBusy(true)
    try {
      const res = await fetch(`${API}/${path}`, init)
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error)
      }
      toast({ title: message })
      await loadUsers()
    } catch (error) {
      toast({
        title: 'Error',
        description:
          (error instanceof Error && error.message) ||
          'Something went wrong. Try again.',
        variant: 'destructive'
      })
    } finally {
      setIsBusy(false)
    }
  }

  function setDeactivated(user: CompanyUser, deactivated: boolean) {
    return send(
      user.id,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deactivated })
      },
      deactivated ? 'User deactivated' : 'User reactivated'
    )
  }

  const query = search.trim().toLowerCase()
  const visible = users.filter(
    (u) =>
      (showDeactivated || !u.deactivatedAt) &&
      (!query ||
        [u.displayName, u.email, u.jobRole].some((value) =>
          value?.toLowerCase().includes(query)
        ))
  )

  function renderActions(user: CompanyUser) {
    const refused = checkUserChange(actor, user, {})
    if (refused) {
      return <span className='text-xs text-muted-foreground'>{refused}</span>
    }
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant='ghost'
            size='icon'
            aria-label={`Actions for ${user.displayName}`}
            disabled={isBusy}
          >
            <MoreHorizontal className='h-4 w-4' />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align='end'>
          <DropdownMenuItem onSelect={() => setEditing(user)}>
            Edit
          </DropdownMenuItem>
          {user.invitePending && !user.deactivatedAt && (
            <DropdownMenuItem
              onSelect={() =>
                send(`${user.id}/invite`, { method: 'POST' }, 'Invitation sent')
              }
            >
              Resend invitation
            </DropdownMenuItem>
          )}
          {user.id !== actor.id &&
            (user.deactivatedAt ? (
              <DropdownMenuItem onSelect={() => setDeactivated(user, false)}>
                Reactivate
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onSelect={() => setDeactivating(user)}>
                Deactivate
              </DropdownMenuItem>
            ))}
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }

  const columns: ColumnDef<typeof dataTableFeatures, CompanyUser>[] = [
    {
      accessorKey: 'displayName',
      header: 'Name',
      cell: ({ row }) => (
        <span className='font-medium'>{row.original.displayName}</span>
      )
    },
    {
      accessorKey: 'email',
      header: 'Email',
      enableSorting: false,
      cell: ({ row }) =>
        row.original.email ?? (
          <span className='text-muted-foreground'>Signs on the kiosk</span>
        )
    },
    {
      accessorKey: 'jobRole',
      header: 'Job role',
      enableSorting: false,
      cell: ({ row }) => row.original.jobRole ?? '—'
    },
    {
      id: 'access',
      header: 'Access',
      enableSorting: false,
      cell: ({ row }) =>
        levelName(row.original.role, row.original.companyPermissions)
    },
    {
      id: 'status',
      header: 'Status',
      enableSorting: false,
      cell: ({ row }) => {
        const { label, variant } = statusOf(row.original)
        return <Badge variant={variant}>{label}</Badge>
      }
    },
    {
      id: 'actions',
      header: 'Actions',
      enableSorting: false,
      meta: { align: 'right' },
      cell: ({ row }) => renderActions(row.original)
    }
  ]

  return (
    <div className='space-y-6'>
      <PageHeader
        title='Users'
        description='The people in your company and what they can do.'
        actions={
          <Button onClick={() => setEditing(null)}>
            <Plus className='mr-2 h-4 w-4' />
            Add user
          </Button>
        }
      />

      <div className='flex flex-col gap-3 sm:flex-row sm:items-center'>
        <div className='relative flex-1'>
          <Search className='absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground' />
          <Input
            type='search'
            aria-label='Search users'
            placeholder='Search users...'
            className='pl-8'
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className='flex items-center gap-2'>
          <Switch
            id='show-deactivated'
            checked={showDeactivated}
            onCheckedChange={setShowDeactivated}
          />
          <Label htmlFor='show-deactivated'>Show deactivated</Label>
        </div>
      </div>

      {loadError ? (
        <p role='alert' className='text-sm text-destructive'>
          {loadError}
        </p>
      ) : (
        <DataTable
          columns={columns}
          data={visible}
          getRowId={(user) => user.id}
          isLoading={isLoading}
          emptyTitle='No users found'
        />
      )}

      {editing !== undefined && (
        <UserFormDialog
          user={editing}
          users={users}
          actor={actor}
          onClose={() => setEditing(undefined)}
          onSaved={(message) => {
            setEditing(undefined)
            toast({ title: message })
            loadUsers()
          }}
        />
      )}

      {deactivating && (
        <UserDeactivateDialog
          name={deactivating.displayName}
          isBusy={isBusy}
          onClose={() => setDeactivating(null)}
          onConfirm={async () => {
            await setDeactivated(deactivating, true)
            setDeactivating(null)
          }}
        />
      )}
    </div>
  )
}
