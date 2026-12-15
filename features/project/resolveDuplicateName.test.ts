import { describe, expect, it, vi } from 'vitest'
import type { StoredProjectMeta } from '@/features/project/projectStore'
import { resolveDuplicateName } from '@/features/project/resolveDuplicateName'

const project = (id: string, name: string): StoredProjectMeta => ({
  id,
  name,
  savedAt: '2026-01-01T00:00:00.000Z',
  kind: 'project',
})

describe('resolveDuplicateName', () => {
  it('proposes the next free name when the name is taken', async () => {
    const known = [project('a', 'Song'), project('b', 'Song (2)')]
    const ask = vi.fn(async (request: { suggestedName: string }) => ({
      action: 'rename' as const,
      name: request.suggestedName,
    }))
    const onRename = vi.fn()

    const result = await resolveDuplicateName({ known, name: 'Song', kind: 'project', ask, onRename })

    expect(ask).toHaveBeenCalledOnce()
    expect(ask).toHaveBeenCalledWith(
      expect.objectContaining({ proposedName: 'Song', existingName: 'Song', suggestedName: 'Song (3)' }),
    )
    expect(onRename).toHaveBeenCalledOnce()
    expect(onRename).toHaveBeenCalledWith('Song (3)')
    expect(result).toEqual({ action: 'proceed', name: 'Song (3)' })
  })

  it('does not prompt when re-saving the open project under its own name', async () => {
    const known = [project('a', 'Song')]
    const ask = vi.fn()

    const result = await resolveDuplicateName({
      known,
      name: 'Song',
      kind: 'project',
      excludeId: 'a',
      ask,
    })

    expect(ask).not.toHaveBeenCalled()
    expect(result).toEqual({ action: 'proceed', name: 'Song' })
  })
})
