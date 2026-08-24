'use client'

import { useCallback, useState } from 'react'

const STORAGE_KEY = 'musicvisualizer:has-seen-editor-tour'

function readStoredBool(key: string, defaultValue: boolean): boolean {
  if (typeof window === 'undefined') return defaultValue
  const raw = window.localStorage.getItem(key)
  if (raw === '0') return false
  if (raw === '1') return true
  return defaultValue
}

function writeStoredBool(key: string, value: boolean) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(key, value ? '1' : '0')
}

export function useEditorTourSeen() {
  const [seen, setSeenState] = useState(() => readStoredBool(STORAGE_KEY, false))

  const markSeen = useCallback(() => {
    setSeenState(true)
    writeStoredBool(STORAGE_KEY, true)
  }, [])

  return { seen, markSeen }
}
