'use client'

import { useCallback, useEffect, useState } from 'react'
import { EDITOR_TOUR_SEEN_KEY } from '@/lib/hooks/useEditorTourSeen'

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

function hasSeenTour(): boolean {
  try {
    return window.localStorage.getItem(EDITOR_TOUR_SEEN_KEY) === '1'
  } catch {
    return false
  }
}

/**
 * Desktop starts open. Phones start collapsed — except on the first visit, where the tour opens
 * the panel right away; staying open avoids it springing open and shoving the canvas down.
 */
function defaultOpenForViewport(): boolean {
  return window.innerWidth >= MOBILE_MAX_WIDTH || !hasSeenTour()
}

/** Persist sidebar panel open/closed; collapsed under 640px once the tour has been seen. */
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
