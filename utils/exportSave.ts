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
  startIn: SaveFilePickerOptions['startIn'] = 'desktop',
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
 * Prefer directory picker for an accurate folder path.
 * Fall back to save-file picker when folder selection fails (e.g. Desktop root).
 */
export async function pickExportLocation(
  suggestedName: string,
  format: ExportFormat,
): Promise<ExportLocationPick | null> {
  const dirResult = await pickExportDirectory()
  if (dirResult.status === 'picked') {
    const displayPath = await buildExportDisplayPath(dirResult.handle, suggestedName)
    return { kind: 'directory', handle: dirResult.handle, displayPath }
  }
  if (dirResult.status === 'cancelled') {
    return null
  }

  const fileHandle = await pickSaveFileHandle(suggestedName, format, 'desktop')
  if (!fileHandle) return null

  // Same picker id re-opens the folder where the file was saved.
  const parentResult = await pickExportDirectory({
    id: 'mv-export-save',
    mode: 'read',
    startIn: fileHandle,
  })

  const directoryHandle =
    parentResult.status === 'picked' ? parentResult.handle : null
  const displayPath = await buildFileExportDisplayPath(fileHandle, directoryHandle)

  return {
    kind: 'file',
    handle: fileHandle,
    directoryHandle,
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

export async function saveExportBlob(
  blob: Blob,
  filename: string,
  fileHandle: FileSystemFileHandle | null,
  directoryHandle?: FileSystemDirectoryHandle | null,
  displayPath?: string | null,
): Promise<SaveExportResult & { fileHandle?: FileSystemFileHandle }> {
  if (directoryHandle) {
    const target = await directoryHandle.getFileHandle(filename, { create: true })
    await writeBlobToFileHandle(target, blob)
    const destinationLabel =
      displayPath ?? (await buildExportDisplayPath(directoryHandle, filename))
    return {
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
      destinationLabel,
      usedPicker: true,
      fileHandle,
    }
  }

  downloadBlob(blob, filename)
  return {
    destinationLabel: 'Downloads',
    usedPicker: false,
  }
}
