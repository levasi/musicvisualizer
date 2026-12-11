'use client'

import { useCallback } from 'react'
import { useStoredBoolean } from '@/lib/hooks/useStoredBoolean'

export const EDITOR_TOUR_SEEN_KEY = 'musicvisualizer:has-seen-editor-tour'

export function useEditorTourSeen() {
  const { value: seen, setValue } = useStoredBoolean(EDITOR_TOUR_SEEN_KEY, false)
  const markSeen = useCallback(() => setValue(true), [setValue])
  return { seen, markSeen }
}
