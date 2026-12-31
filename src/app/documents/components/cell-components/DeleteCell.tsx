'use client'

import { Trash2 } from 'lucide-react'
import { useState } from 'react'

import { useLibrary } from '@/app/documents/library-context'
import { toRelativePath } from '@/app/documents/library-path'
import { DeleteConfirmationModal } from '@/components/delete-confirmation-modal'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/use-toast'
import { useSession } from '@/lib/auth-client'

interface DeleteCellProps {
  readonly name: string
  readonly isFolder?: boolean
  readonly path?: string
}

export function DeleteCell({
  name,
  isFolder = false,
  path = ''
}: DeleteCellProps) {
  const { data: session } = useSession()
  const [isDeleting, setIsDeleting] = useState(false)
  const [showConfirmation, setShowConfirmation] = useState(false)
  const { rootPath } = useLibrary()

  const handleDeleteClick = () => {
    if (!session || isDeleting) return
    setShowConfirmation(true)
  }

  const confirmDelete = async () => {
    if (!session || isDeleting) return

    setIsDeleting(true)
    try {
      // Use the items format to properly represent the file or folder
      const response = await fetch('/api/documents/delete', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          items: [
            {
              name: name,
              isFolder: isFolder,
              path: path || name
            }
          ]
        })
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error ?? 'Delete failed')
      }

      toast({
        title: 'Document deleted',
        description: `${toRelativePath(name, rootPath)} has been deleted successfully.`,
        duration: 3000
      })

      // Refresh the page to update the document list
      window.location.reload()
    } catch (error) {
      console.error('Delete error:', error)
      toast({
        title: 'Delete failed',
        description:
          error instanceof Error ? error.message : 'Failed to delete document',
        variant: 'destructive',
        duration: 3000
      })
    } finally {
      setIsDeleting(false)
      setShowConfirmation(false)
    }
  }

  return (
    <>
      <Button
        variant='ghost'
        size='icon'
        onClick={handleDeleteClick}
        disabled={!session || isDeleting}
        className='text-destructive hover:text-destructive'
        title='Delete'
      >
        <Trash2 className={isDeleting ? 'animate-pulse' : ''} />
      </Button>

      {showConfirmation && (
        <DeleteConfirmationModal
          items={[
            {
              name: name,
              isFolder: isFolder,
              path: path || name
            }
          ]}
          onConfirm={confirmDelete}
          onCancel={() => setShowConfirmation(false)}
          isDeleting={isDeleting}
          rootPath={rootPath}
        />
      )}
    </>
  )
}
