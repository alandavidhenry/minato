// src/components/document-breadcrumb.tsx
'use client'

import { Folder, Home } from 'lucide-react'
import Link from 'next/link'

import { folderUrl, toRelativePath } from '@/app/documents/library-path'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb'

interface DocumentBreadcrumbProps {
  readonly currentPath: string
  readonly basePath?: string
  readonly rootPath?: string
  readonly rootLabel?: string
}

export function DocumentBreadcrumb({
  currentPath,
  basePath = '/documents',
  rootPath = '',
  rootLabel = 'Root'
}: DocumentBreadcrumbProps) {
  const relative = toRelativePath(currentPath, rootPath)

  // At the root, don't show breadcrumb
  if (!relative) {
    return null
  }

  // Split the path into segments
  const segments = relative.split('/').filter(Boolean)

  // Generate breadcrumb items with proper paths
  const breadcrumbItems = [
    { name: rootLabel, path: rootPath }, // Root folder
    ...segments.map((segment, index) => {
      const path = [rootPath, ...segments.slice(0, index + 1)]
        .filter(Boolean)
        .join('/')
      return { name: segment, path }
    })
  ]

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {breadcrumbItems.map((item, index) => (
          <BreadcrumbItem key={item.path}>
            <Link
              href={folderUrl(item.path, basePath, rootPath)}
              className='flex items-center transition-colors hover:text-foreground'
            >
              {index === 0 ? (
                <Home className='h-3 w-3 mr-1' />
              ) : (
                <Folder className='h-3 w-3 mr-1' />
              )}
              {item.name}
            </Link>
            {index < breadcrumbItems.length - 1 && <BreadcrumbSeparator />}
          </BreadcrumbItem>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  )
}
