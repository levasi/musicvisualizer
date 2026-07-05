import type { ExportHistoryEntry } from '~/types/export'

const STORAGE_KEY = 'mv-export-history-v1'
const MAX_ENTRIES = 20

export function loadExportHistory(): ExportHistoryEntry[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as ExportHistoryEntry[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function appendExportHistory(entry: ExportHistoryEntry): ExportHistoryEntry[] {
  const next = [entry, ...loadExportHistory()].slice(0, MAX_ENTRIES)
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  }
  return next
}

export function clearExportHistory(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(STORAGE_KEY)
  }
}
