import { FolderOpen } from 'lucide-react'
import { notFound } from 'next/navigation'

import { columns } from '@/app/documents/components/columns'
import { DataTable } from '@/app/documents/data-table'
import { LibraryProvider } from '@/app/documents/library-context'
import { CreateFolderButton } from '@/components/create-folder-button'
import { DocumentBreadcrumb } from '@/components/document-breadcrumb'
import { DragDropUploader } from '@/components/drag-drop-uploader'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { UpLevelButton } from '@/components/up-level-button'
import { canAccessPath } from '@/lib/file-access'
import { getFileManager } from '@/lib/file-system'
import { listBlobs } from '@/lib/list-blobs'

import { requireCompanyLibrary } from './library'
import { isSignedRecordsPath, resolveLibraryPath } from './library-path'

export const dynamic = 'force-dynamic'

const LIBRARY = { basePath: '/customer/files', rootLabel: 'Files' }

export default async function CompanyFilesPage({
  searchParams
}: {
  readonly searchParams: Promise<{ path?: string | string[] }>
}) {
  const scope = await requireCompanyLibrary()
  const rootPath = scope.root

  const path = resolveLibraryPath(rootPath, (await searchParams).path)
  if (path === null || !canAccessPath(scope, path, 'read')) notFound()

  const atRoot = path === rootPath
  // A new company folder may hold nothing yet, so only subfolders must exist
  if (!atRoot && !(await getFileManager().folderExists(path))) notFound()

  const canAdd = canAccessPath(scope, path, 'add')
  const documents = (await listBlobs(false, path)).map((item) => ({
    ...item,
    readOnly: !canAccessPath(
      scope,
      item.isFolder ? item.path : item.name,
      'write'
    )
  }))

  return (
    <LibraryProvider value={{ ...LIBRARY, rootPath, canShare: scope.canWrite }}>
      <div className='grid gap-4'>
        <PageHeader title='Files' description="Your company's documents" />

        <DocumentBreadcrumb
          currentPath={path}
          rootPath={rootPath}
          {...LIBRARY}
        />

        <div className='flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center'>
          <div>
            <UpLevelButton
              currentPath={path}
              rootPath={rootPath}
              basePath={LIBRARY.basePath}
            />
          </div>
          {canAdd && (
            <div className='flex flex-wrap gap-2'>
              <CreateFolderButton
                currentPath={path}
                rootPath={rootPath}
                rootLabel={LIBRARY.rootLabel}
              />
              <DragDropUploader currentPath={path} />
            </div>
          )}
        </div>

        {isSignedRecordsPath(path, rootPath) && (
          <p className='text-sm text-muted-foreground'>
            Signed records are read-only.
          </p>
        )}

        {documents.length === 0 ? (
          <EmptyState
            icon={FolderOpen}
            title={atRoot ? 'No files yet' : 'This folder is empty'}
            className='rounded-md border'
          />
        ) : (
          <DataTable columns={columns} data={documents} selectable={canAdd} />
        )}
      </div>
    </LibraryProvider>
  )
}
