'use client'

import { useCallback } from 'react'
import { useStoredBoolean } from '@/lib/hooks/useStoredBoolean'

const STORAGE_KEY = 'musicvisualizer:has-seen-editor-tour'

export function useEditorTourSeen() {
  const { value: seen, setValue } = useStoredBoolean(STORAGE_KEY, false)
  const markSeen = useCallback(() => setValue(true), [setValue])
  return { seen, markSeen }
}
