const DB_NAME = 'mv-export-path-anchors'
const STORE_NAME = 'anchors'
const DB_VERSION = 1
const ANCHORS_KEY = 'list'

export interface DirectoryAnchor {
  displayPrefix: string
  handle: FileSystemDirectoryHandle
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME)
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Failed to open export path DB'))
  })
}

export async function loadDirectoryAnchors(): Promise<DirectoryAnchor[]> {
  if (typeof indexedDB === 'undefined') return []
  const db = await openDb()
  try {
    return await new Promise<DirectoryAnchor[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const request = tx.objectStore(STORE_NAME).get(ANCHORS_KEY)
      request.onsuccess = () => resolve((request.result as DirectoryAnchor[] | undefined) ?? [])
      request.onerror = () => reject(request.error ?? new Error('Failed to read export path anchors'))
    })
  } finally {
    db.close()
  }
}

export async function saveDirectoryAnchors(anchors: DirectoryAnchor[]): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  const db = await openDb()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).put(anchors, ANCHORS_KEY)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save export path anchors'))
    })
  } finally {
    db.close()
  }
}

export async function upsertDirectoryAnchor(
  handle: FileSystemDirectoryHandle,
  displayPrefix: string,
): Promise<void> {
  const anchors = await loadDirectoryAnchors()
  const prefix = displayPrefix.trim() || handle.name

  let found = false
  const next: DirectoryAnchor[] = []

  for (const anchor of anchors) {
    const same =
      typeof anchor.handle.isSameEntry === 'function'
        ? await anchor.handle.isSameEntry(handle)
        : anchor.handle.name === handle.name

    if (same) {
      found = true
      next.push({
        handle,
        displayPrefix:
          prefix.length >= anchor.displayPrefix.length ? prefix : anchor.displayPrefix,
      })
    } else {
      next.push(anchor)
    }
  }

  if (!found) {
    next.push({ handle, displayPrefix: prefix })
  }

  await saveDirectoryAnchors(next.slice(-12))
}
