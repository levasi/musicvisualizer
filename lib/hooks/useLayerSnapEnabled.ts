'use client'

import { useCallback, useState } from 'react'

const STORAGE_KEY = 'musicvisualizer:layer-snap-enabled'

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

export function useLayerSnapEnabled(defaultEnabled = true) {
  const [enabled, setEnabledState] = useState(() => readStoredBool(STORAGE_KEY, defaultEnabled))

  const setEnabled = useCallback((next: boolean) => {
    setEnabledState(next)
    writeStoredBool(STORAGE_KEY, next)
  }, [])

  const toggle = useCallback(() => {
    setEnabledState((prev) => {
      const next = !prev
      writeStoredBool(STORAGE_KEY, next)
      return next
    })
  }, [])

  return { enabled, setEnabled, toggle }
}
