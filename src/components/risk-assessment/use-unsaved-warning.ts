'use client'

import { useEffect } from 'react'

const MESSAGE = 'You have unsaved changes. Leave without saving?'

/** Asks before closing the tab or following a link while edits are unsaved */
export function useUnsavedWarning(isDirty: boolean) {
  useEffect(() => {
    if (!isDirty) return

    function beforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
    }

    // In-app links do not fire beforeunload
    function onClick(event: MouseEvent) {
      const link = (event.target as Element).closest?.('a[href]')
      const href = link?.getAttribute('href')
      if (!href || href.startsWith('#')) return
      if (link?.getAttribute('target') === '_blank') return
      if (!window.confirm(MESSAGE)) {
        event.preventDefault()
        event.stopPropagation()
      }
    }

    window.addEventListener('beforeunload', beforeUnload)
    document.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('beforeunload', beforeUnload)
      document.removeEventListener('click', onClick, true)
    }
  }, [isDirty])
}
