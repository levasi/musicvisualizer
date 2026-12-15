import type { StoredProjectMeta } from '@/features/project/projectStore'
import { listAccountTemplates } from '@/features/project/projectAccount'
import type { PublishTemplateCatalog } from '@/types/template'
import {
  catalogMetaToPublishCatalog,
  fetchBuiltinCatalog,
  listCatalogTemplates,
} from '@/features/templates/catalogTemplates'

/** A template a new name could collide with, plus what overwriting it needs. */
export type KnownTemplate = StoredProjectMeta & {
  source: 'catalog' | 'builtin'
  /** Existing catalog details to keep on overwrite (null when the template has none). */
  catalog: PublishTemplateCatalog | null
}

/**
 * Every template a new one could collide with by name: published catalog
 * templates, the user's own templates, and visible built-ins. Each entry
 * remembers how to overwrite it and which catalog details to keep.
 */
export async function loadKnownTemplates(): Promise<KnownTemplate[]> {
  const byId = new Map<string, KnownTemplate>()
  try {
    const { hidden, templates } = await fetchBuiltinCatalog()
    const hiddenIds = new Set(hidden)
    for (const entry of templates) {
      if (hiddenIds.has(entry.id)) continue
      byId.set(entry.id, {
        id: entry.id,
        name: entry.name,
        savedAt: entry.savedAt,
        kind: 'template',
        source: 'builtin',
        catalog: catalogMetaToPublishCatalog(entry),
      })
    }
  } catch {
    // Built-ins are optional for duplicate checks.
  }
  try {
    const catalog = await listCatalogTemplates()
    for (const entry of catalog) {
      byId.set(entry.id, {
        id: entry.id,
        name: entry.name,
        savedAt: entry.savedAt,
        kind: 'template',
        source: 'catalog',
        catalog: catalogMetaToPublishCatalog(entry),
      })
    }
  } catch {
    // Fall through to account templates.
  }
  try {
    const accountTemplates = await listAccountTemplates()
    for (const entry of accountTemplates) {
      if (byId.has(entry.id)) continue
      byId.set(entry.id, {
        ...entry,
        kind: 'template',
        source: 'catalog',
        catalog: null,
      })
    }
  } catch {
    // Duplicate checks still work with whatever we loaded.
  }
  return [...byId.values()]
}
