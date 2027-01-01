'use client'

import { createContext, useContext } from 'react'

export interface Library {
  basePath: string
  /** Storage folder the library starts at; '' for the full library */
  rootPath: string
  rootLabel: string
  /** Whether this person may create links for people outside */
  canShare: boolean
}

const LibraryContext = createContext<Library>({
  basePath: '/documents',
  rootPath: '',
  rootLabel: 'Root',
  canShare: true
})

export const LibraryProvider = LibraryContext.Provider

export function useLibrary(): Library {
  return useContext(LibraryContext)
}
