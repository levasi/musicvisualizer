import { getExportLocation } from '~/features/export/exportLocationStore'

export type ShowInFolderResult =
  | { ok: true }
  | { ok: false; message: string }

/**
 * Re-open a file picker starting at the export's folder.
 * Browsers cannot launch Finder/Explorer. showDirectoryPicker is avoided
 * because Chromium blocks Desktop/Documents/Downloads ("contains system files").
 */
export async function showExportInFolder(exportId: string): Promise<ShowInFolderResult> {
  const location = await getExportLocation(exportId)
  const startIn = location?.fileHandle ?? location?.directoryHandle
  if (!startIn) {
    return {
      ok: false,
      message:
        'Folder location is unavailable for this export. Save again and confirm the save dialog.',
    }
  }

  const permission = await startIn.requestPermission?.({ mode: 'read' })
  if (permission != null && permission !== 'granted') {
    return { ok: false, message: 'Permission denied to open the export folder.' }
  }

  const openPicker = window.showOpenFilePicker
  if (!openPicker) {
    return { ok: false, message: 'Your browser does not support opening folders.' }
  }

  try {
    // Opens in the parent folder of a file handle (or inside a directory handle).
    // The selection itself is unused — this is only a reveal affordance.
    await openPicker({
      id: 'mv-export-reveal',
      multiple: false,
      startIn,
    })
    return { ok: true }
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') {
      return { ok: true }
    }
    throw e
  }
}
