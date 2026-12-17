// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MusicVisualizerProject } from '@/types/project'
import type { StoredProjectMeta } from '@/features/project/projectStore'
import type { NamePromptResolution } from '@/lib/providers/name-prompt-provider'

const account = vi.hoisted(() => ({
  projects: [] as StoredProjectMeta[],
}))
const askName = vi.hoisted(() =>
  vi.fn(async (): Promise<NamePromptResolution> => ({ action: 'cancel' })),
)

vi.mock('@/lib/providers/auth-provider', () => ({
  useAuth: () => ({ user: { id: 'user-1' }, isLoggedIn: true, loaded: true }),
}))
vi.mock('@/lib/providers/auth-ui-provider', () => ({
  useAuthUi: () => ({ openLogin: vi.fn(), setBeforeSignIn: vi.fn() }),
}))
vi.mock('@/lib/providers/confirm-dialog-provider', () => ({
  useConfirmDialog: () => ({ confirm: vi.fn(async () => true) }),
}))
vi.mock('@/lib/providers/duplicate-project-name-provider', () => ({
  useDuplicateProjectNameDialog: () => ({ ask: vi.fn(async () => ({ action: 'cancel' })) }),
}))
vi.mock('@/lib/providers/name-prompt-provider', () => ({
  useNamePromptDialog: () => ({ ask: askName }),
}))
vi.mock('@/features/project/signInDraftStore', () => ({
  saveSignInDraft: vi.fn(async () => {}),
  takeSignInDraft: vi.fn(async () => null),
}))
vi.mock('@/features/project/projectAccount', () => ({
  listAccountProjects: vi.fn(async () => account.projects),
  listAccountTemplates: vi.fn(async () => []),
  loadAccountEntry: vi.fn(),
  loadProjectFromAccount: vi.fn(),
  deleteProjectFromAccount: vi.fn(),
  saveTemplateToAccount: vi.fn(),
  updateProjectInAccount: vi.fn(async (id: string, project: MusicVisualizerProject) => {
    const meta = { id, name: project.name, savedAt: project.savedAt, kind: 'project' as const }
    account.projects = account.projects.map((p) => (p.id === id ? meta : p))
    return meta
  }),
  saveProjectToAccount: vi.fn(async (project: MusicVisualizerProject) => {
    const meta = { id: '5a7ed001-79de-401f-9e70-1050905151df', name: project.name, savedAt: project.savedAt, kind: 'project' as const }
    account.projects = [meta, ...account.projects]
    return meta
  }),
  renameProjectInAccount: vi.fn(async (id: string, name: string) => {
    account.projects = account.projects.map((p) => (p.id === id ? { ...p, name } : p))
    return account.projects.find((p) => p.id === id)!
  }),
}))

// Embedding template images needs network access; the saved payload's content is not under test.
vi.mock('@/features/project/projectFile', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/project/projectFile')>()),
  buildProjectFile: vi.fn(async (params: { name: string; preset: unknown; settings: unknown }) => ({
    version: 1,
    name: params.name,
    savedAt: new Date().toISOString(),
    preset: params.preset,
    settings: params.settings,
  })),
}))

const { useStudioProjects } = await import('./useStudioProjects')
const projectAccount = await import('@/features/project/projectAccount')

function renderStudio() {
  let settings = {} as never
  const visualizer = {
    applyProject: vi.fn(),
    getState: () => null,
    getAudioBlob: async () => null,
    setPreset: vi.fn(),
    loadSettings: vi.fn(),
  }
  return renderHook(() =>
    useStudioProjects({
      visualizerRef: { current: visualizer } as never,
      visualizerReady: true,
      settings,
      getSettings: () => settings,
      preset: 'default' as never,
      loadSettings: (next) => {
        settings = next as never
      },
      setPreset: vi.fn(),
      applyLoadedProject: async (project) => {
        settings = project.settings as never
      },
      initialTemplateId: 'white-snow',
    }),
  )
}

beforeEach(() => {
  vi.mocked(projectAccount.saveProjectToAccount).mockClear()
  askName.mockReset().mockResolvedValue({ action: 'cancel' })
  account.projects = []
  window.history.replaceState(null, '', '/editor?template=white-snow')
})

describe('useStudioProjects rename', () => {
  it('saves an unsaved template copy under the new name and shows that name as current', async () => {
    const { result } = renderStudio()
    await waitFor(() => expect(result.current.studioReady).toBe(true))
    expect(result.current.isForkedBuiltinTemplate).toBe(true)

    await act(async () => {
      result.current.setDraftProjectName('White Snow renamed')
    })

    await waitFor(() => expect(result.current.currentProjectId).toBe('5a7ed001-79de-401f-9e70-1050905151df'))
    expect(result.current.projectName).toBe('White Snow renamed')
    expect(result.current.isForkedBuiltinTemplate).toBe(false)
    expect(window.location.pathname + window.location.search).toBe('/editor/white-snow-renamed')
  })

  it('renaming the open saved project from the list updates the current name', async () => {
    const { result } = renderStudio()
    await waitFor(() => expect(result.current.studioReady).toBe(true))
    await act(async () => {
      result.current.setDraftProjectName('First name')
    })
    await waitFor(() => expect(result.current.currentProjectId).toBe('5a7ed001-79de-401f-9e70-1050905151df'))

    await act(async () => {
      await result.current.renameProjectById('5a7ed001-79de-401f-9e70-1050905151df', 'Second name')
    })

    expect(result.current.projectName).toBe('Second name')
    expect(window.location.pathname).toBe('/editor/second-name')
  })
})

describe('useStudioProjects draft rename saves', () => {
  it('does not save when the name is applied unchanged', async () => {
    const { result } = renderStudio()
    await waitFor(() => expect(result.current.studioReady).toBe(true))

    await act(async () => {
      result.current.setDraftProjectName(result.current.projectName)
    })

    expect(projectAccount.saveProjectToAccount).not.toHaveBeenCalled()
    expect(result.current.currentProjectId).toBeNull()
  })

  it('creates one project when two renames happen before the first save finishes', async () => {
    const { result } = renderStudio()
    await waitFor(() => expect(result.current.studioReady).toBe(true))

    await act(async () => {
      result.current.setDraftProjectName('First')
      result.current.setDraftProjectName('Second')
    })
    await waitFor(() => expect(result.current.currentProjectId).not.toBeNull())

    expect(projectAccount.saveProjectToAccount).toHaveBeenCalledTimes(1)
  })
})

describe('useStudioProjects save without a name', () => {
  async function renderBlankProject() {
    const { result } = renderStudio()
    await waitFor(() => expect(result.current.studioReady).toBe(true))
    await act(async () => {
      await result.current.createNew()
    })
    act(() => result.current.markDirty())
    return result
  }

  it('asks for a name and saves under it', async () => {
    askName.mockResolvedValue({ action: 'confirm', name: 'My song' })
    const result = await renderBlankProject()

    await act(async () => {
      await result.current.save()
    })

    expect(askName).toHaveBeenCalledTimes(1)
    expect(account.projects.map((p) => p.name)).toEqual(['My song'])
    expect(result.current.projectName).toBe('My song')
    expect(window.location.pathname).toBe('/editor/my-song')

    // Named now: the next save does not ask again.
    act(() => result.current.markDirty())
    await act(async () => {
      await result.current.save()
    })
    expect(askName).toHaveBeenCalledTimes(1)
  })

  it('saves nothing and keeps the changes when the prompt is cancelled', async () => {
    const result = await renderBlankProject()

    await act(async () => {
      await result.current.save()
    })

    expect(askName).toHaveBeenCalledTimes(1)
    expect(projectAccount.saveProjectToAccount).not.toHaveBeenCalled()
    expect(result.current.isDirty).toBe(true)
    expect(result.current.busy).toBe(false)
  })

  it('does not ask when the project already has a name', async () => {
    const { result } = renderStudio()
    await waitFor(() => expect(result.current.studioReady).toBe(true))
    act(() => result.current.markDirty())

    await act(async () => {
      await result.current.save()
    })

    expect(askName).not.toHaveBeenCalled()
    expect(projectAccount.saveProjectToAccount).toHaveBeenCalledTimes(1)
  })
})

describe('useStudioProjects delete', () => {
  async function renderWithSavedProject() {
    const rendered = renderStudio()
    const { result } = rendered
    await waitFor(() => expect(result.current.studioReady).toBe(true))
    await act(async () => {
      result.current.setDraftProjectName('Doomed')
    })
    await waitFor(() => expect(result.current.currentProjectId).toBe('5a7ed001-79de-401f-9e70-1050905151df'))
    return rendered
  }

  it('keeps the deleted open project as an unsaved copy and drops it from the URL', async () => {
    const { result } = await renderWithSavedProject()

    await act(async () => {
      await result.current.removeProject('5a7ed001-79de-401f-9e70-1050905151df', 'Doomed')
    })

    expect(result.current.currentProjectId).toBeNull()
    expect(result.current.projectName).toBe('Doomed')
    expect(result.current.isDirty).toBe(true)
    expect(window.location.pathname + window.location.search).toBe('/editor')
  })

  it('keeps the open project when a different one is deleted', async () => {
    account.projects = [{ id: 'other', name: 'Other', savedAt: '2026-12-01T00:00:00.000Z', kind: 'project' }]
    const { result } = await renderWithSavedProject()

    await act(async () => {
      await result.current.removeProject('other', 'Other')
    })

    expect(result.current.currentProjectId).toBe('5a7ed001-79de-401f-9e70-1050905151df')
    expect(result.current.projectName).toBe('Doomed')
    expect(window.location.pathname + window.location.search).toBe('/editor/doomed')
  })
})
