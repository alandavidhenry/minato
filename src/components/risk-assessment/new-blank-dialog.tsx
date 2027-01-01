'use client'

import { Plus } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export function NewBlankDialog({
  onCreate,
  busy
}: {
  readonly onCreate: (title: string) => void
  readonly busy: boolean
}) {
  const [title, setTitle] = useState('')

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button>
          <Plus className='h-4 w-4' /> New blank risk assessment
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New blank risk assessment</DialogTitle>
        </DialogHeader>
        <form
          className='space-y-4'
          onSubmit={(e) => {
            e.preventDefault()
            if (title.trim()) onCreate(title.trim())
          }}
        >
          <div className='space-y-1'>
            <Label htmlFor='ra-new-title'>Activity or task</Label>
            <Input
              id='ra-new-title'
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type='submit' disabled={busy || !title.trim()}>
              {busy ? 'Creating…' : 'Create'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
