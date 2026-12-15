import { downloadBlob } from '~/utils/download'
import type { ExportFileFormat } from '~/types/export'
import {
  buildExportDisplayPath,
  buildFileExportDisplayPath,
} from '~/features/export/exportPathResolver'

export function supportsSaveFilePicker(): boolean {
  return typeof window !== 'undefined' && 'showSaveFilePicker' in window
}

const FILE_TYPES: Record<ExportFileFormat, { mime: string; description: string; ext: string[] }> = {
  mp4: { mime: 'video/mp4', description: 'MP4 video', ext: ['.mp4'] },
  webm: { mime: 'video/webm', description: 'WebM video', ext: ['.webm'] },
  png: { mime: 'image/png', description: 'PNG image', ext: ['.png'] },
  jpeg: { mime: 'image/jpeg', description: 'JPEG image', ext: ['.jpg', '.jpeg'] },
}

export type ExportLocationPick =
  | { kind: 'directory'; handle: FileSystemDirectoryHandle; displayPath: string }
  | {
      kind: 'file'
      handle: FileSystemFileHandle
      directoryHandle: FileSystemDirectoryHandle | null
      displayPath: string
    }

export function formatExportLocationPath(folderLabel: string, filename: string): string {
  const folder = folderLabel.trim()
  const file = filename.trim()
  if (!folder) return file
  if (!file) return folder
  return `${folder}/${file}`
}

export async function pickSaveFileHandle(
  suggestedName: string,
  format: ExportFileFormat,
  startIn: SaveFilePickerOptions['startIn'] = 'downloads',
): Promise<FileSystemFileHandle | null> {
  if (!supportsSaveFilePicker()) return null

  try {
    const picker = window.showSaveFilePicker
    if (!picker) return null
    return await picker({
      id: 'mv-export-save',
      suggestedName,
      startIn,
      types: [
        {
          description: FILE_TYPES[format].description,
          accept: { [FILE_TYPES[format].mime]: FILE_TYPES[format].ext },
        },
      ],
    })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return null
    return null
  }
}

/**
 * Pick where the export will be written.
 *
 * Uses the save-file picker — not showDirectoryPicker. Chromium blocks
 * Desktop/Documents/Downloads in the directory picker ("contains system files").
 */
export async function pickExportLocation(
  suggestedName: string,
  format: ExportFileFormat,
): Promise<ExportLocationPick | null> {
  const fileHandle = await pickSaveFileHandle(suggestedName, format, 'downloads')
  if (!fileHandle) return null

  const displayPath = await buildFileExportDisplayPath(fileHandle, null)
  return {
    kind: 'file',
    handle: fileHandle,
    directoryHandle: null,
    displayPath,
  }
}

export async function writeBlobToFileHandle(
  handle: FileSystemFileHandle,
  blob: Blob,
): Promise<void> {
  const writable = await handle.createWritable()
  await writable.write(blob)
  await writable.close()
}

export interface SaveExportResult {
  destinationLabel: string
  usedPicker: boolean
}

export type SaveExportOutcome =
  | (SaveExportResult & { fileHandle?: FileSystemFileHandle; status: 'saved' })
  | { status: 'cancelled' }

function formatFromFilename(filename: string): ExportFileFormat {
  const ext = filename.toLowerCase().split('.').pop()
  if (ext === 'webm' || ext === 'png') return ext
  if (ext === 'jpg' || ext === 'jpeg') return 'jpeg'
  return 'mp4'
}

export async function saveExportBlob(
  blob: Blob,
  filename: string,
  fileHandle: FileSystemFileHandle | null,
  directoryHandle?: FileSystemDirectoryHandle | null,
  displayPath?: string | null,
): Promise<SaveExportOutcome> {
  if (directoryHandle) {
    const target = await directoryHandle.getFileHandle(filename, { create: true })
    await writeBlobToFileHandle(target, blob)
    const destinationLabel =
      displayPath ?? (await buildExportDisplayPath(directoryHandle, filename))
    return {
      status: 'saved',
      destinationLabel,
      usedPicker: true,
      fileHandle: target,
    }
  }

  if (fileHandle) {
    await writeBlobToFileHandle(fileHandle, blob)
    const destinationLabel =
      displayPath ?? (await buildFileExportDisplayPath(fileHandle, null))
    return {
      status: 'saved',
      destinationLabel,
      usedPicker: true,
      fileHandle,
    }
  }

  // Prefer the save-file picker so a cancelled dialog is detectable.
  // The <a download> fallback cannot tell cancel from success.
  if (supportsSaveFilePicker()) {
    const handle = await pickSaveFileHandle(
      filename,
      formatFromFilename(filename),
      'downloads',
    )
    if (!handle) return { status: 'cancelled' }

    await writeBlobToFileHandle(handle, blob)
    const destinationLabel = await buildFileExportDisplayPath(handle, null)
    return {
      status: 'saved',
      destinationLabel,
      usedPicker: true,
      fileHandle: handle,
    }
  }

  downloadBlob(blob, filename)
  return {
    status: 'saved',
    destinationLabel: 'Downloads',
    usedPicker: false,
  }
}
