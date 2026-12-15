const DB_NAME = 'mv-export-locations'
const STORE_NAME = 'locations'
const DB_VERSION = 1

export interface StoredExportLocation {
  exportId: string
  directoryHandle?: FileSystemDirectoryHandle
  fileHandle?: FileSystemFileHandle
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'exportId' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Failed to open export location DB'))
  })
}

export async function saveExportLocation(
  exportId: string,
  location: Omit<StoredExportLocation, 'exportId'>,
): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  const db = await openDb()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).put({ exportId, ...location })
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save export location'))
    })
  } finally {
    db.close()
  }
}

export async function getExportLocation(
  exportId: string,
): Promise<StoredExportLocation | null> {
  if (typeof indexedDB === 'undefined') return null
  const db = await openDb()
  try {
    return await new Promise<StoredExportLocation | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const request = tx.objectStore(STORE_NAME).get(exportId)
      request.onsuccess = () => resolve((request.result as StoredExportLocation | undefined) ?? null)
      request.onerror = () => reject(request.error ?? new Error('Failed to read export location'))
    })
  } finally {
    db.close()
  }
}
