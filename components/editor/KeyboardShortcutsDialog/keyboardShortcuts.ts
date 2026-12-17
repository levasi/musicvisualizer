/** Keys are shown as separate caps. `mod` is ⌘ on Apple devices and Ctrl elsewhere. */
export interface KeyboardShortcut {
  label: string
  /** Alternative combinations that do the same thing. */
  combos: string[][]
}

export interface KeyboardShortcutGroup {
  title: string
  shortcuts: KeyboardShortcut[]
}

/**
 * Every shortcut the editor handles. This list is only for display: update it when a handler
 * changes (useEditorKeyboardShortcuts, MusicVisualizer, LayersPanel, usePreviewViewport,
 * PixiTextLayerTransform, AudioFrequencyGraph).
 */
export const KEYBOARD_SHORTCUT_GROUPS: KeyboardShortcutGroup[] = [
  {
    title: 'Project',
    shortcuts: [
      { label: 'Save', combos: [['mod', 'S']] },
      { label: 'Undo', combos: [['mod', 'Z']] },
      { label: 'Redo', combos: [['mod', 'shift', 'Z'], ['mod', 'Y']] },
    ],
  },
  {
    title: 'Playback and view',
    shortcuts: [
      { label: 'Play or pause', combos: [['Space']] },
      { label: 'Toggle fullscreen', combos: [['F']] },
      { label: 'Zoom canvas', combos: [['mod', 'Scroll']] },
      { label: 'Pan canvas', combos: [['Middle-click', 'Drag']] },
      { label: 'Reset canvas view', combos: [['mod', '0']] },
    ],
  },
  {
    title: 'Selected layers',
    shortcuts: [
      { label: 'Add or remove from selection', combos: [['shift', 'Click']] },
      { label: 'Duplicate', combos: [['mod', 'D']] },
      { label: 'Delete', combos: [['Delete'], ['Backspace']] },
      { label: 'Move up in the list', combos: [['mod', '↑']] },
      { label: 'Move down in the list', combos: [['mod', '↓']] },
      { label: 'Nudge', combos: [['Arrow keys']] },
      { label: 'Nudge further', combos: [['shift', 'Arrow keys']] },
      { label: 'Resize from one side', combos: [['mod', 'Drag side handle']] },
      { label: 'Rotate in 15° steps', combos: [['shift', 'Drag near a corner']] },
      { label: 'Cancel reordering', combos: [['Esc']] },
    ],
  },
  {
    title: 'Frequency graph',
    shortcuts: [
      { label: 'Delete selected band', combos: [['Delete'], ['Backspace']] },
      { label: 'Drag band in finer steps', combos: [['shift', 'Drag']] },
      { label: 'Zoom', combos: [['Scroll']] },
      { label: 'Pan when zoomed in', combos: [['shift', 'Scroll']] },
    ],
  },
]

export function isApplePlatform(): boolean {
  return typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/.test(navigator.userAgent)
}

export function shortcutKeyLabel(key: string, apple: boolean): string {
  if (key === 'mod') return apple ? '⌘' : 'Ctrl'
  if (key === 'shift') return apple ? '⇧' : 'Shift'
  return key
}
