'use client'

import { useCallback, useEffect, useState } from 'react'

function readStoredBool(key: string, defaultValue: boolean): boolean {
  try {
    const raw = window.localStorage.getItem(key)
    if (raw === '0') return false
    if (raw === '1') return true
  } catch {
    // private mode / disabled storage
  }
  return defaultValue
}

function writeStoredBool(key: string, value: boolean) {
  try {
    window.localStorage.setItem(key, value ? '1' : '0')
  } catch {
    // private mode / disabled storage
  }
}

/** Persist a boolean in localStorage without reading it during SSR/hydration. */
export function useStoredBoolean(key: string, defaultValue: boolean) {
  const [value, setValueState] = useState(defaultValue)

  useEffect(() => {
    setValueState(readStoredBool(key, defaultValue))
  }, [defaultValue, key])

  const setValue = useCallback(
    (next: boolean) => {
      setValueState(next)
      writeStoredBool(key, next)
    },
    [key],
  )

  const toggle = useCallback(() => {
    setValueState((prev) => {
      const next = !prev
      writeStoredBool(key, next)
      return next
    })
  }, [key])

  return { value, setValue, toggle }
}
