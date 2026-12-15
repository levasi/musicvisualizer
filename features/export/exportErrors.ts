function isExportCancelled(error: unknown): boolean {
  if (error instanceof DOMException && error.name === 'AbortError') return true
  if (error instanceof Error) {
    return /\b(cancel(l)?ed|abort(ed)?)\b/i.test(error.message)
  }
  return false
}

const FRIENDLY_EXPORT_MESSAGES = new Set([
  'Load audio before exporting.',
  'Audio file is not available.',
  'Cloud render is not available yet. Use browser export for now.',
  'Visualizer canvas is not ready.',
  'Render produced an empty file.',
  'Recording produced an empty file.',
])

/** Returns null when export was stopped by the user (no error to show). */
export function getExportErrorMessage(error: unknown): string | null {
  if (isExportCancelled(error)) return null

  if (!(error instanceof Error)) {
    return 'Something went wrong while exporting. Please try again.'
  }

  const message = error.message.trim()
  if (!message) {
    return 'Something went wrong while exporting. Please try again.'
  }

  if (FRIENDLY_EXPORT_MESSAGES.has(message)) return message

  if (/rendermediaonweb/i.test(message)) {
    return 'Video rendering was interrupted. Please try again.'
  }

  return 'Export failed. Please try again.'
}
