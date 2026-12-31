import { notFound } from 'next/navigation'

import { PDFDocumentViewer } from '@/app/documents/view/[...name]/pdf-document-viewer'
import { canAccessPath } from '@/lib/file-access'

import { requireCompanyLibrary } from '../../library'
import { resolveLibraryPath } from '../../library-path'

export const dynamic = 'force-dynamic'

// The segments are the path within the company folder; see the /documents
// viewer for why this is a catch-all
function decodeName(segments: string[]): string | null {
  try {
    return segments.map(decodeURIComponent).join('/')
  } catch {
    return null
  }
}

export default async function CompanyFileViewPage({
  params
}: {
  readonly params: Promise<{ name: string[] }>
}) {
  const scope = await requireCompanyLibrary()
  const name = decodeName((await params).name)
  const path = name ? resolveLibraryPath(scope.root, name) : null

  if (!path || path === scope.root || !canAccessPath(scope, path, 'read')) {
    notFound()
  }

  return (
    <PDFDocumentViewer
      fileName={path}
      basePath='/customer/files'
      rootPath={scope.root}
      canWrite={canAccessPath(scope, path, 'write')}
    />
  )
}
