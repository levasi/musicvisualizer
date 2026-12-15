'use client'

import { useCallback, useRef, useState } from 'react'
import type { VisualizerSettings } from '@/types/visualizer'
import { cloneVisualizerSettings } from '@/features/project/settingsClone'
import { stripLayerSelection } from '@/features/project/settingsSelection'

const DEFAULT_MAX_ENTRIES = 50
/** Coalesce rapid edits (slider drag, etc.) into one undo step. */
const COALESCE_MS = 400

interface SettingsHistoryApi {
  canUndo: boolean
  canRedo: boolean
  /** Call with the current settings *before* applying a user edit. */
  recordBeforeChange: (current: VisualizerSettings) => void
  undo: (current: VisualizerSettings) => VisualizerSettings | null
  redo: (current: VisualizerSettings) => VisualizerSettings | null
  clear: () => void
}

/**
 * Undo/redo stack for visualizer settings. Coalesces bursty patches so one
 * gesture (e.g. dragging a slider) becomes a single undo step.
 */
export function useSettingsHistory(maxEntries = DEFAULT_MAX_ENTRIES): SettingsHistoryApi {
  const pastRef = useRef<VisualizerSettings[]>([])
  const futureRef = useRef<VisualizerSettings[]>([])
  const lastRecordAtRef = useRef(0)
  const [version, setVersion] = useState(0)

  const bump = useCallback(() => setVersion((v) => v + 1), [])

  const recordBeforeChange = useCallback(
    (current: VisualizerSettings) => {
      const now = Date.now()
      if (now - lastRecordAtRef.current > COALESCE_MS) {
        // Selection is transient UI state — keep it out of undo snapshots.
        pastRef.current = [
          ...pastRef.current,
          stripLayerSelection(cloneVisualizerSettings(current)),
        ].slice(-maxEntries)
      }
      futureRef.current = []
      lastRecordAtRef.current = now
      bump()
    },
    [bump, maxEntries],
  )

  const undo = useCallback(
    (current: VisualizerSettings): VisualizerSettings | null => {
      const past = pastRef.current
      if (past.length === 0) return null
      const previous = past[past.length - 1]!
      pastRef.current = past.slice(0, -1)
      futureRef.current = [
        ...futureRef.current,
        stripLayerSelection(cloneVisualizerSettings(current)),
      ].slice(-maxEntries)
      lastRecordAtRef.current = 0
      bump()
      const restored = cloneVisualizerSettings(previous)
      restored.selectedLayerId = current.selectedLayerId
      restored.selectedLayerIds = [...(current.selectedLayerIds ?? [])]
      return restored
    },
    [bump, maxEntries],
  )

  const redo = useCallback(
    (current: VisualizerSettings): VisualizerSettings | null => {
      const future = futureRef.current
      if (future.length === 0) return null
      const next = future[future.length - 1]!
      futureRef.current = future.slice(0, -1)
      pastRef.current = [
        ...pastRef.current,
        stripLayerSelection(cloneVisualizerSettings(current)),
      ].slice(-maxEntries)
      lastRecordAtRef.current = 0
      bump()
      const restored = cloneVisualizerSettings(next)
      restored.selectedLayerId = current.selectedLayerId
      restored.selectedLayerIds = [...(current.selectedLayerIds ?? [])]
      return restored
    },
    [bump, maxEntries],
  )

  const clear = useCallback(() => {
    pastRef.current = []
    futureRef.current = []
    lastRecordAtRef.current = 0
    bump()
  }, [bump])

  return {
    canUndo: pastRef.current.length > 0,
    canRedo: futureRef.current.length > 0,
    recordBeforeChange,
    undo,
    redo,
    clear,
  }
}
