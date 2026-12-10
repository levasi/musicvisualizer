import type { MusicVisualizerProject } from '@/types/project'

/**
 * Holds the editor's unsaved project across the full-page Google OAuth
 * redirect, so signing in to save never throws away the user's work.
 * IndexedDB (not localStorage) because projects embed audio/images (MBs).
 */

const DB_NAME = 'mv-sign-in-draft'
const STORE_NAME = 'drafts'
const DB_VERSION = 1
const DRAFT_KEY = 'pending'
/** Drafts older than this are ignored (abandoned sign-in). */
const DRAFT_MAX_AGE_MS = 60 * 60 * 1000

export interface SignInDraft {
  project: MusicVisualizerProject
  /** Editor path the draft belongs to (restored only there). */
  path: string
  sourceTemplateId: string | null
  createdAt: number
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Failed to open sign-in draft DB'))
  })
}

async function withStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest | null,
): Promise<T | null> {
  if (typeof indexedDB === 'undefined') return null
  const db = await openDb()
  try {
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, mode)
      const request = run(tx.objectStore(STORE_NAME))
      let result: T | null = null
      if (request) request.onsuccess = () => { result = (request.result as T | undefined) ?? null }
      tx.oncomplete = () => resolve(result)
      tx.onerror = () => reject(tx.error ?? new Error('Sign-in draft transaction failed'))
      tx.onabort = () => reject(tx.error ?? new Error('Sign-in draft transaction aborted'))
    })
  } finally {
    db.close()
  }
}

export async function saveSignInDraft(draft: Omit<SignInDraft, 'createdAt'>): Promise<void> {
  await withStore('readwrite', (store) =>
    store.put({ ...draft, createdAt: Date.now() } satisfies SignInDraft, DRAFT_KEY),
  )
}

/** Read and remove the pending draft (one-shot). Returns null when none / stale. */
export async function takeSignInDraft(path: string): Promise<SignInDraft | null> {
  try {
    const draft = await withStore<SignInDraft>('readonly', (store) => store.get(DRAFT_KEY))
    if (!draft) return null
    if (draft.path !== path) return null
    await clearSignInDraft()
    if (!draft.project || Date.now() - draft.createdAt > DRAFT_MAX_AGE_MS) return null
    return draft
  } catch {
    return null
  }
}

export async function clearSignInDraft(): Promise<void> {
  try {
    await withStore('readwrite', (store) => store.delete(DRAFT_KEY))
  } catch {
    /* best effort */
  }
}
