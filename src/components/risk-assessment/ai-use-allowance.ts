'use client'

import { useCallback, useEffect, useState } from 'react'

import { AI_DRAFT_API, type AiAllowance } from './ai-draft-request'

/** This month's AI drafts. Null while loading, or if it cannot be read. */
export function useAiAllowance() {
  const [allowance, setAllowance] = useState<AiAllowance | null>(null)

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(AI_DRAFT_API)
      if (res.ok) setAllowance(await res.json())
    } catch {
      // Drafting itself still reports any problem
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { allowance, refresh }
}
