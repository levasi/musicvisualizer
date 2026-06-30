import type { MusicVisualizerProject } from '~/types/project'

const DB_NAME = 'music-visualizer'
const DB_VERSION = 1
const STORE = 'projects'

import type { ProjectKind } from '~/types/template'

export interface StoredProjectMeta {
  id: string
  name: string
  savedAt: string
  kind?: ProjectKind
  sourceTemplateId?: string | null
}

interface StoredProjectRow extends StoredProjectMeta {
  project: MusicVisualizerProject
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onerror = () => reject(req.error ?? new Error('Failed to open project database'))
    req.onsuccess = () => resolve(req.result)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) {
        const objectStore = db.createObjectStore(STORE, { keyPath: 'id' })
        objectStore.createIndex('savedAt', 'savedAt', { unique: false })
      }
    }
  })
}

function idbRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'))
  })
}

async function withStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => Promise<T>,
): Promise<T> {
  const db = await openDb()
  try {
    const tx = db.transaction(STORE, mode)
    const store = tx.objectStore(STORE)
    const result = await run(store)
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'))
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'))
    })
    return result
  } finally {
    db.close()
  }
}

/** Persist project in the browser (IndexedDB). Returns record id. */
export async function saveProjectToLibrary(project: MusicVisualizerProject): Promise<string> {
  const id = crypto.randomUUID()
  const row: StoredProjectRow = {
    id,
    name: project.name,
    savedAt: project.savedAt,
    project,
  }
  await withStore('readwrite', store => idbRequest(store.put(row)))
  return id
}

export async function listLibraryProjects(): Promise<StoredProjectMeta[]> {
  const rows = await withStore('readonly', store => idbRequest(store.getAll()))
  return rows
    .map(({ id, name, savedAt }) => ({ id, name, savedAt }))
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt))
}

export async function loadProjectFromLibrary(id: string): Promise<MusicVisualizerProject> {
  const row = await withStore('readonly', store => idbRequest(store.get(id)))
  if (!row?.project) throw new Error('Saved project not found')
  return row.project
}

export async function deleteProjectFromLibrary(id: string): Promise<void> {
  await withStore('readwrite', store => idbRequest(store.delete(id)))
}
