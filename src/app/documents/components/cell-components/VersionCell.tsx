'use client'

import { Clock } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { useLibrary } from '@/app/documents/library-context'
import { viewUrl } from '@/app/documents/library-path'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/use-toast'
import { VersionUploadModal } from '@/components/version-upload-modal'
import { useSession } from '@/lib/auth-client'
import { parseFileName } from '@/lib/version-manager'

interface VersionCellProps {
  readonly name: string
  readonly hasVersions: boolean
  readonly versionNumber?: number
  readonly totalVersions?: number
  readonly readOnly?: boolean
}

export function VersionCell({
  name,
  hasVersions,
  versionNumber,
  totalVersions,
  readOnly = false
}: VersionCellProps) {
  const { basePath, rootPath } = useLibrary()
  const { data: session } = useSession()
  const router = useRouter()
  const [showVersionUploadModal, setShowVersionUploadModal] = useState(false)

  // Extract original name for display and versioning
  const { baseName, extension } = parseFileName(name)
  const originalName = `${baseName}${extension}`

  const handleShowVersions = () => {
    if (!session) return

    // If it's a PDF, navigate to the PDF viewer which has version controls
    if (name.toLowerCase().endsWith('.pdf')) {
      router.push(viewUrl(name, basePath, rootPath))
    } else {
      // For non-PDFs, we need a different approach - could be a modal with version list
      // For now, just show a message
      toast({
        title: 'Version management',
        description: 'Version management for non-PDF files is coming soon.'
      })
    }
  }

  const handleNewVersion = () => {
    if (!session) return
    setShowVersionUploadModal(true)
  }

  return (
    <>
      <div className='flex items-center gap-2'>
        {hasVersions ? (
          <Button
            variant='ghost'
            size='sm'
            className='text-xs'
            onClick={handleShowVersions}
            disabled={!session}
          >
            <Clock className='h-3 w-3 mr-1' />
            {versionNumber && totalVersions
              ? `v${versionNumber}/${totalVersions}`
              : 'Versions'}
          </Button>
        ) : (
          !readOnly && (
            <Button
              variant='ghost'
              size='sm'
              className='text-xs'
              onClick={handleNewVersion}
              disabled={!session}
            >
              New Version
            </Button>
          )
        )}
      </div>

      {/* Version Upload Modal */}
      {showVersionUploadModal && (
        <VersionUploadModal
          originalFileName={originalName}
          onClose={() => setShowVersionUploadModal(false)}
          onVersionUploaded={() => window.location.reload()}
          rootPath={rootPath}
        />
      )}
    </>
  )
}
