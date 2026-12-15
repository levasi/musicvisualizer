import { formatExportLocationPath } from '~/features/export/exportSave'
import { loadDirectoryAnchors, upsertDirectoryAnchor } from '~/features/export/exportPathStore'

async function isSameDirectory(
  a: FileSystemDirectoryHandle,
  b: FileSystemDirectoryHandle,
): Promise<boolean> {
  if (a === b) return true
  if (typeof a.isSameEntry === 'function') {
    return a.isSameEntry(b)
  }
  return a.name === b.name
}

async function resolveDirectoryPrefix(
  directoryHandle: FileSystemDirectoryHandle,
): Promise<string> {
  const anchors = await loadDirectoryAnchors()
  let bestPrefix: string | null = null

  for (const anchor of anchors) {
    try {
      if (await isSameDirectory(anchor.handle, directoryHandle)) {
        return anchor.displayPrefix
      }

      const relative = await anchor.handle.resolve(directoryHandle)
      if (!relative) continue

      const prefix = [anchor.displayPrefix, ...relative].filter(Boolean).join('/')
      if (!bestPrefix || prefix.length > bestPrefix.length) {
        bestPrefix = prefix
      }
    } catch {
      // Anchor permission may have expired.
    }
  }

  return bestPrefix ?? directoryHandle.name
}

export async function buildExportDisplayPath(
  directoryHandle: FileSystemDirectoryHandle,
  filename: string,
): Promise<string> {
  const prefix = await resolveDirectoryPrefix(directoryHandle)
  const displayPath = formatExportLocationPath(prefix, filename)
  await upsertDirectoryAnchor(directoryHandle, prefix)
  return displayPath
}

export async function buildFileExportDisplayPath(
  fileHandle: FileSystemFileHandle,
  directoryHandle?: FileSystemDirectoryHandle | null,
): Promise<string> {
  if (directoryHandle) {
    return buildExportDisplayPath(directoryHandle, fileHandle.name)
  }

  const anchors = await loadDirectoryAnchors()
  for (const anchor of anchors) {
    try {
      const relative = await anchor.handle.resolve(fileHandle)
      if (!relative) continue
      return [anchor.displayPrefix, ...relative].filter(Boolean).join('/')
    } catch {
      // Anchor permission may have expired.
    }
  }

  return fileHandle.name
}
