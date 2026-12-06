'use client'

import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'musicvisualizer:sidebar-panel-open'
const MOBILE_MAX_WIDTH = 640

function readStoredOpen(): boolean | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw === '0') return false
    if (raw === '1') return true
  } catch {
    // private mode / disabled storage
  }
  return null
}

function writeStoredOpen(value: boolean) {
  try {
    window.localStorage.setItem(STORAGE_KEY, value ? '1' : '0')
  } catch {
    // private mode / disabled storage
  }
}

function defaultOpenForViewport(): boolean {
  return window.innerWidth >= MOBILE_MAX_WIDTH
}

/** Persist sidebar panel open/closed; first visit collapses under 640px. */
export function useSidebarPanelOpen() {
  const [open, setOpenState] = useState(true)

  useEffect(() => {
    const stored = readStoredOpen()
    setOpenState(stored ?? defaultOpenForViewport())
  }, [])

  const setOpen = useCallback((next: boolean) => {
    setOpenState(next)
    writeStoredOpen(next)
  }, [])

  const toggle = useCallback(() => {
    setOpenState((prev) => {
      const next = !prev
      writeStoredOpen(next)
      return next
    })
  }, [])

  return { open, setOpen, toggle }
}
