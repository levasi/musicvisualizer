'use client'

import { useCallback, useState } from 'react'

const STORAGE_KEY = 'musicvisualizer:spectrum-panel-visible'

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

export function useSpectrumPanelVisible(defaultVisible = true) {
  const [visible, setVisibleState] = useState(() => readStoredBool(STORAGE_KEY, defaultVisible))

  const setVisible = useCallback((next: boolean) => {
    setVisibleState(next)
    writeStoredBool(STORAGE_KEY, next)
  }, [])

  const toggle = useCallback(() => {
    setVisibleState((prev) => {
      const next = !prev
      writeStoredBool(STORAGE_KEY, next)
      return next
    })
  }, [])

  return { visible, setVisible, toggle }
}
