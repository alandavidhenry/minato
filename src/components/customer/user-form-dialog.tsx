'use client'

import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import type { UserActor } from '@/lib/company-user-rules'
import type { CompanyUser } from '@/lib/company-users'
import {
  ACCESS_LEVELS,
  COMPANY_PERMISSION_LABELS,
  COMPANY_PERMISSIONS,
  normaliseCompanyPermissions,
  type AccessLevel,
  type CompanyPermission
} from '@/types/company-permissions'
import { UserRole } from '@/types/rbac'

import {
  applyLevel,
  buildUserPatch,
  COMPANY_ADMIN_LEVEL,
  levelName,
  togglePermission,
  type LevelName,
  type UserForm
} from './user-access'

const NO_MANAGER = 'none'

interface UserFormDialogProps {
  /** Null to add someone */
  readonly user: CompanyUser | null
  readonly users: CompanyUser[]
  readonly actor: UserActor
  readonly onClose: () => void
  readonly onSaved: (message: string) => void
}

function initialForm(user: CompanyUser | null): UserForm {
  return {
    displayName: user?.displayName ?? '',
    email: user?.email ?? '',
    jobRole: user?.jobRole ?? '',
    lineManagerId: user?.lineManagerId ?? '',
    role: user?.role ?? UserRole.CUSTOMER_USER,
    companyPermissions: normaliseCompanyPermissions(user?.companyPermissions)
  }
}

// Mounted only while open, so its state starts fresh each time
export function UserFormDialog({
  user,
  users,
  actor,
  onClose,
  onSaved
}: UserFormDialogProps) {
  const [form, setForm] = useState<UserForm>(() => initialForm(user))
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const set = (values: Partial<UserForm>) =>
    setForm((current) => ({ ...current, ...values }))

  const hasEmail = user ? !!user.email : form.email.trim() !== ''
  const isSelf = user?.id === actor.id
  const lockedReason = isSelf
    ? 'You cannot change your own access.'
    : !hasEmail
      ? 'Someone without an email signs on the kiosk and has no access to give.'
      : ''
  const isAdmin = form.role === UserRole.CUSTOMER_ADMIN
  const holds = (permission: CompanyPermission) =>
    actor.permissions.includes(permission)

  const managers = users.filter(
    (u) => u.email && !u.deactivatedAt && u.id !== user?.id
  )

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError('')

    // Without an email there is no access, whatever was ticked earlier
    const values: UserForm =
      hasEmail || user
        ? form
        : { ...form, role: UserRole.CUSTOMER_USER, companyPermissions: [] }
    if (!hasEmail && !values.lineManagerId) {
      setError('Choose a line manager for someone without an email')
      return
    }

    const body = user
      ? buildUserPatch(user, values)
      : { ...values, lineManagerId: values.lineManagerId || null }
    if (user && Object.keys(body).length === 0) {
      onClose()
      return
    }

    setIsSaving(true)
    try {
      const res = await fetch(
        user
          ? `/api/customer/admin/users/${user.id}`
          : '/api/customer/admin/users',
        {
          method: user ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        }
      )
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? 'Something went wrong. Try again.')
        return
      }
      if (user) onSaved('Changes saved')
      else if (data.inviteSent === false) {
        onSaved('User added, but the invitation could not be sent')
      } else {
        onSaved(
          data.inviteSent ? 'User added and invitation sent' : 'User added'
        )
      }
    } catch {
      setError('Something went wrong. Try again.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-md'>
        <form onSubmit={handleSubmit} className='space-y-4'>
          <DialogHeader>
            <DialogTitle>{user ? 'Edit user' : 'Add user'}</DialogTitle>
            <DialogDescription>
              {user
                ? (user.email ?? 'Signs on the kiosk')
                : 'With an email they get an invitation. Without one they sign on the kiosk.'}
            </DialogDescription>
          </DialogHeader>

          <div className='space-y-2'>
            <Label htmlFor='user-name'>Name</Label>
            <Input
              id='user-name'
              value={form.displayName}
              onChange={(e) => set({ displayName: e.target.value })}
              maxLength={100}
              required
            />
          </div>

          {!user && (
            <div className='space-y-2'>
              <Label htmlFor='user-email'>Email (optional)</Label>
              <Input
                id='user-email'
                type='email'
                value={form.email}
                onChange={(e) => set({ email: e.target.value })}
                maxLength={254}
              />
            </div>
          )}

          <div className='space-y-2'>
            <Label htmlFor='user-job-role'>Job role (optional)</Label>
            <Input
              id='user-job-role'
              value={form.jobRole}
              onChange={(e) => set({ jobRole: e.target.value })}
              maxLength={100}
            />
          </div>

          <div className='space-y-2'>
            <Label htmlFor='user-manager'>
              {hasEmail ? 'Line manager (optional)' : 'Line manager'}
            </Label>
            <Select
              value={form.lineManagerId || NO_MANAGER}
              onValueChange={(value) =>
                set({ lineManagerId: value === NO_MANAGER ? '' : value })
              }
            >
              <SelectTrigger id='user-manager'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_MANAGER}>None</SelectItem>
                {managers.map((manager) => (
                  <SelectItem key={manager.id} value={manager.id}>
                    {manager.displayName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className='space-y-2'>
            <Label htmlFor='user-level'>Access</Label>
            <Select
              value={
                hasEmail
                  ? levelName(form.role, form.companyPermissions)
                  : 'Worker'
              }
              onValueChange={(value) => {
                if (value !== 'Custom') {
                  set(applyLevel(value as Exclude<LevelName, 'Custom'>))
                }
              }}
              disabled={!!lockedReason}
            >
              <SelectTrigger id='user-level'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(ACCESS_LEVELS) as AccessLevel[]).map((level) => {
                  const allowed = ACCESS_LEVELS[level].every(holds)
                  return (
                    <SelectItem key={level} value={level} disabled={!allowed}>
                      {level}
                      {!allowed && ' (more than your access)'}
                    </SelectItem>
                  )
                })}
                <SelectItem
                  value={COMPANY_ADMIN_LEVEL}
                  disabled={!actor.isCompanyAdmin}
                >
                  {COMPANY_ADMIN_LEVEL}
                  {!actor.isCompanyAdmin && ' (company admins only)'}
                </SelectItem>
                <SelectItem value='Custom' disabled>
                  Custom
                </SelectItem>
              </SelectContent>
            </Select>
            {lockedReason && (
              <p className='text-sm text-muted-foreground'>{lockedReason}</p>
            )}
          </div>

          {hasEmail && (
            <fieldset className='space-y-2'>
              <legend className='text-sm font-medium'>Can also</legend>
              {isAdmin && (
                <p className='text-sm text-muted-foreground'>
                  A company admin can do everything.
                </p>
              )}
              {COMPANY_PERMISSIONS.map((permission) => (
                <div key={permission} className='flex items-start gap-2'>
                  <Checkbox
                    id={`user-${permission}`}
                    checked={
                      isAdmin || form.companyPermissions.includes(permission)
                    }
                    disabled={isAdmin || isSelf || !holds(permission)}
                    onCheckedChange={(checked) =>
                      set({
                        companyPermissions: togglePermission(
                          form.companyPermissions,
                          permission,
                          checked === true
                        )
                      })
                    }
                  />
                  <Label htmlFor={`user-${permission}`} className='font-normal'>
                    {COMPANY_PERMISSION_LABELS[permission]}
                    {!holds(permission) && (
                      <span className='block text-xs text-muted-foreground'>
                        You do not have this access
                      </span>
                    )}
                  </Label>
                </div>
              ))}
            </fieldset>
          )}

          {error && (
            <p
              role='alert'
              className='rounded-md bg-destructive/10 p-3 text-sm text-destructive'
            >
              {error}
            </p>
          )}

          <DialogFooter className='gap-2'>
            <Button type='button' variant='outline' onClick={onClose}>
              Cancel
            </Button>
            <Button type='submit' disabled={isSaving}>
              {isSaving ? 'Saving...' : user ? 'Save' : 'Add user'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
