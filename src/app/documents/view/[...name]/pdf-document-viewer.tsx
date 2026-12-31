'use client'

import dynamic from 'next/dynamic'
import { useEffect, useState, useCallback } from 'react'

import { toRelativePath, viewUrl } from '@/app/documents/library-path'
import { VersionUploadModal } from '@/components/version-upload-modal'
import { parseFileName } from '@/lib/version-manager'

import { PDFErrorView } from './components/PDFErrorView'
import { PDFToolbar } from './components/PDFToolbar'
import { fetchPdf, fetchVersionInfo } from './services/pdf-service'

const PDFRenderer = dynamic(
  () => import('./components/PDFRenderer').then((m) => m.PDFRenderer),
  { ssr: false }
)

interface PDFDocumentViewerProps {
  readonly fileName: string
  readonly basePath?: string
  readonly rootPath?: string
  readonly canWrite?: boolean
}

export function PDFDocumentViewer({
  fileName,
  basePath = '/documents',
  rootPath = '',
  canWrite = true
}: PDFDocumentViewerProps) {
  const [pdfData, setPdfData] = useState<Uint8Array | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [currentVersion, setCurrentVersion] = useState<number>(1)
  const [totalVersions, setTotalVersions] = useState<number>(1)
  const [showUploadModal, setShowUploadModal] = useState(false)
  const [currentFileName, setCurrentFileName] = useState(fileName)

  // Extract original file name for display
  const { baseName, extension } = parseFileName(fileName)
  const displayName = `${baseName}${extension}`

  // Fetch PDF data
  const loadPdf = useCallback(async (fileNameToFetch: string) => {
    setIsLoading(true)
    try {
      const data = await fetchPdf(fileNameToFetch)
      setPdfData(data)
    } catch (err) {
      console.error('Error fetching PDF:', err)
      setError(err instanceof Error ? err.message : 'Failed to load PDF')
    } finally {
      setIsLoading(false)
    }
  }, [])

  // Fetch document versions to get metadata
  const loadVersionInfo = useCallback(async () => {
    try {
      const { baseName } = parseFileName(fileName)
      if (!baseName) return

      const data = await fetchVersionInfo(baseName)

      // Set total versions count
      setTotalVersions(data.totalVersions || 1)

      // Find the current version number
      const versionInfo = data.versions.find((v) => v.fileName === fileName)
      if (versionInfo) {
        setCurrentVersion(versionInfo.versionNumber)
      }
    } catch (err) {
      console.error('Error fetching version info:', err)
    }
  }, [fileName])

  // Load initial data
  useEffect(() => {
    loadPdf(fileName)
    loadVersionInfo()
    setCurrentFileName(fileName)
  }, [fileName, loadVersionInfo, loadPdf])

  // Handle version change
  const handleVersionChange = async (versionFileName: string) => {
    if (versionFileName !== currentFileName) {
      setCurrentFileName(versionFileName)
      loadPdf(versionFileName)

      window.history.replaceState(
        {},
        '',
        viewUrl(versionFileName, basePath, rootPath)
      )

      // Update the current version number
      try {
        const { baseName } = parseFileName(versionFileName)
        if (!baseName) return

        const data = await fetchVersionInfo(baseName)

        // Find the current version number for the selected file
        const versionInfo = data.versions.find(
          (v) => v.fileName === versionFileName
        )
        if (versionInfo) {
          setCurrentVersion(versionInfo.versionNumber)
        }
      } catch (err) {
        console.error('Error updating version info:', err)
      }
    }
  }

  // Handle new version upload
  const handleVersionUploaded = () => {
    // Refresh version information
    loadVersionInfo()
  }

  // Show error if there's a problem loading the PDF
  if (error) {
    return <PDFErrorView error={error} backHref={basePath} />
  }

  return (
    <div className='container mx-auto py-4'>
      <div className='flex flex-col gap-4'>
        <PDFToolbar
          displayName={toRelativePath(displayName, rootPath)}
          currentFileName={currentFileName}
          currentVersion={currentVersion}
          totalVersions={totalVersions}
          onVersionChange={handleVersionChange}
          onNewVersion={() => setShowUploadModal(true)}
          canWrite={canWrite}
        />

        <PDFRenderer
          pdfData={pdfData}
          isLoading={isLoading}
          fileName={toRelativePath(displayName, rootPath)}
        />
      </div>

      {/* Version upload modal */}
      {showUploadModal && (
        <VersionUploadModal
          originalFileName={displayName}
          onClose={() => setShowUploadModal(false)}
          onVersionUploaded={handleVersionUploaded}
          rootPath={rootPath}
        />
      )}
    </div>
  )
}
