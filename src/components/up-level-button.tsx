'use client'

import { ArrowUp } from 'lucide-react'
import { useRouter } from 'next/navigation'

import { folderUrl, toRelativePath } from '@/app/documents/library-path'
import { Button } from '@/components/ui/button'

interface UpLevelButtonProps {
  readonly currentPath: string
  readonly basePath?: string
  readonly rootPath?: string
}

export function UpLevelButton({
  currentPath,
  basePath = '/documents',
  rootPath = ''
}: UpLevelButtonProps) {
  const router = useRouter()

  if (!toRelativePath(currentPath, rootPath)) {
    return null
  }

  const handleGoUp = () => {
    const parentPath = currentPath.split('/').slice(0, -1).join('/')
    router.push(folderUrl(parentPath, basePath, rootPath))
  }

  return (
    <Button variant='outline' size='sm' onClick={handleGoUp} className='gap-1'>
      <ArrowUp className='h-4 w-4' />
      <span>Up a level</span>
    </Button>
  )
}
