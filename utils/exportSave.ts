import { downloadBlob } from '~/utils/download'
import type { ExportFormat } from '~/types/export'
import {
  buildExportDisplayPath,
  buildFileExportDisplayPath,
} from '~/utils/exportPathResolver'

export function supportsSaveFilePicker(): boolean {
  return typeof window !== 'undefined' && 'showSaveFilePicker' in window
}

export function supportsDirectoryPicker(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window
}

const MIME_BY_FORMAT: Record<ExportFormat, string> = {
  mp4: 'video/mp4',
  webm: 'video/webm',
}

export type ExportLocationPick =
  | { kind: 'directory'; handle: FileSystemDirectoryHandle; displayPath: string }
  | {
      kind: 'file'
      handle: FileSystemFileHandle
      directoryHandle: FileSystemDirectoryHandle | null
      displayPath: string
    }

export type DirectoryPickResult =
  | { status: 'picked'; handle: FileSystemDirectoryHandle }
  | { status: 'cancelled' }
  | { status: 'failed' }

export function formatExportLocationPath(folderLabel: string, filename: string): string {
  const folder = folderLabel.trim()
  const file = filename.trim()
  if (!folder) return file
  if (!file) return folder
  return `${folder}/${file}`
}

export async function pickExportDirectory(
  options?: Pick<DirectoryPickerOptions, 'id' | 'mode' | 'startIn'>,
): Promise<DirectoryPickResult> {
  if (!supportsDirectoryPicker()) return { status: 'failed' }

  try {
    const picker = window.showDirectoryPicker
    if (!picker) return { status: 'failed' }
    const handle = await picker({
      id: options?.id ?? 'mv-export',
      mode: options?.mode ?? 'readwrite',
      startIn: options?.startIn,
    })
    return { status: 'picked', handle }
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return { status: 'cancelled' }
    return { status: 'failed' }
  }
}

export async function pickSaveFileHandle(
  suggestedName: string,
  format: ExportFormat,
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
          description: format === 'mp4' ? 'MP4 video' : 'WebM video',
          accept: { [MIME_BY_FORMAT[format]]: [`.${format}`] },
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
  format: ExportFormat,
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

function formatFromFilename(filename: string): ExportFormat {
  return filename.toLowerCase().endsWith('.webm') ? 'webm' : 'mp4'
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
