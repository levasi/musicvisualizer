'use client'

import { useEffect } from 'react'

function isEditableKeyboardTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return true
  if (target instanceof HTMLSelectElement) return true
  if (target.isContentEditable) return true
  return !!target.closest(
    '[contenteditable="true"], [role="dialog"], [data-confirm-dialog]',
  )
}

function isModKey(event: KeyboardEvent) {
  return event.metaKey || event.ctrlKey
}

interface UseEditorKeyboardShortcutsOptions {
  onSave: () => void
  onUndo: () => void
  onRedo: () => void
  onResetView: () => void
}

/** Cmd/Ctrl+S save, Cmd/Ctrl+Z undo, Cmd/Ctrl+Shift+Z / Y redo, Cmd/Ctrl+0 reset canvas view. */
export function useEditorKeyboardShortcuts({
  onSave,
  onUndo,
  onRedo,
  onResetView,
}: UseEditorKeyboardShortcutsOptions) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isModKey(event)) return
      if (isEditableKeyboardTarget(event.target)) return

      const key = event.key.toLowerCase()

      if (key === 's') {
        event.preventDefault()
        onSave()
        return
      }

      if (key === 'z' && !event.shiftKey && !event.altKey) {
        event.preventDefault()
        onUndo()
        return
      }

      if ((key === 'z' && event.shiftKey) || key === 'y') {
        event.preventDefault()
        onRedo()
        return
      }

      // Replaces the browser's page-zoom reset while the editor is open.
      if (key === '0') {
        event.preventDefault()
        onResetView()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onRedo, onResetView, onSave, onUndo])
}
