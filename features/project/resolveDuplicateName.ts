import type { StoredProjectMeta } from '@/features/project/projectStore'
import { findDuplicateProjectName, suggestUniqueProjectName } from '@/features/project/projectName'

type AskDuplicateName = (request: {
  proposedName: string
  existingName: string
  suggestedName: string
  entity?: 'project' | 'template'
}) => Promise<{ action: 'cancel' } | { action: 'overwrite' } | { action: 'rename'; name: string }>

/**
 * Keep asking the user until `name` no longer collides with `known`, they pick an entry to
 * overwrite, or they cancel. The prompt is injected so this stays free of UI code.
 */
export async function resolveDuplicateName<T extends StoredProjectMeta>(params: {
  known: T[]
  name: string
  kind: 'project' | 'template'
  excludeId?: string | null
  ask: AskDuplicateName
  /** Called each time the user picks a new name. */
  onRename?: (name: string) => void
}): Promise<{ action: 'cancel' } | { action: 'proceed'; name: string; overwrite?: T }> {
  const { known, kind, excludeId, ask, onRename } = params
  const options = kind === 'template' ? { kind } : { excludeId }
  let name = params.name

  while (true) {
    const duplicate = findDuplicateProjectName(known, name, options)
    if (!duplicate) return { action: 'proceed', name }

    const resolution = await ask({
      proposedName: name,
      existingName: duplicate.name,
      suggestedName: suggestUniqueProjectName(known, name, options),
      ...(kind === 'template' ? { entity: 'template' as const } : {}),
    })

    if (resolution.action === 'cancel') return resolution
    if (resolution.action === 'overwrite') return { action: 'proceed', name, overwrite: duplicate }
    name = resolution.name
    onRename?.(name)
  }
}
