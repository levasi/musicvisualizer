import { getExportLocation } from '~/utils/exportLocationStore'

export type ShowInFolderResult =
  | { ok: true }
  | { ok: false; message: string }

/** Re-open the folder where a picker-based export was saved. */
export async function showExportInFolder(exportId: string): Promise<ShowInFolderResult> {
  const location = await getExportLocation(exportId)
  if (!location?.directoryHandle) {
    return {
      ok: false,
      message:
        'Folder location is unavailable. Export again with Choose location… to enable Show in folder.',
    }
  }

  const permission = await location.directoryHandle.requestPermission?.({ mode: 'read' })
  if (permission !== 'granted') {
    return { ok: false, message: 'Permission denied to open the export folder.' }
  }

  const picker = window.showDirectoryPicker
  if (!picker) {
    return { ok: false, message: 'Your browser does not support opening folders.' }
  }

  try {
    await picker({
      id: 'mv-export',
      mode: 'read',
      startIn: location.directoryHandle,
    })
    return { ok: true }
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') {
      return { ok: true }
    }
    throw e
  }
}
