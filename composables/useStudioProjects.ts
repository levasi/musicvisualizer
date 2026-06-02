import type { MusicVisualizerProject } from '~/types/project'
import type { VisualizerPreset, VisualizerSettings } from '~/types/visualizer'
import { createDefaultProject, DEFAULT_PROJECT_NAME } from '~/utils/defaultProject'
import {
  deleteProjectFromAccount,
  listAccountProjects,
  loadProjectFromAccount,
  renameProjectInAccount,
  saveProjectToAccount,
  updateProjectInAccount,
} from '~/utils/projectAccount'
import { buildProjectFile } from '~/utils/projectFile'
import type { StoredProjectMeta } from '~/utils/projectStore'

const LAST_PROJECT_KEY = 'mv-last-project-id'

type VisualizerHandle = {
  getAudioBlob: () => Promise<{ blob: Blob; name: string } | null>
  getState?: () => { preset: VisualizerPreset; settings: VisualizerSettings }
  applyProject: (project: MusicVisualizerProject) => Promise<void>
  setPreset: (p: VisualizerPreset) => void
  updateSettings: (s: Partial<VisualizerSettings>) => void
  loadFile?: (file: File) => Promise<void>
}

export function useStudioProjects(options: {
  visualizerRef: Ref<VisualizerHandle | null>
  settings: VisualizerSettings
  preset: Ref<VisualizerPreset>
  loadSettings: (next: VisualizerSettings) => void
  setPreset: (p: VisualizerPreset) => void
  syncVisualizerSettings: () => void
  applyLoadedProject: (project: MusicVisualizerProject) => Promise<void>
  onNewProject?: () => void
  defaultAudioUrl?: string
}) {
  const router = useRouter()
  const { user, isLoggedIn, loaded: authLoaded } = useAuth()
  const { confirm } = useConfirmDialog()

  const menuOpen = ref(false)
  const projects = ref<StoredProjectMeta[]>([])
  const projectsLoading = ref(false)
  const busy = ref(false)
  const message = ref<string | null>(null)

  const currentProjectId = ref<string | null>(null)
  const projectName = ref(DEFAULT_PROJECT_NAME)
  const savedProjectName = ref<string | null>(null)
  const isDirty = ref(false)
  const saveAsMode = ref(false)

  const currentLabel = computed(() => {
    const name = projectName.value.trim() || 'Untitled project'
    if (!authLoaded.value) return 'Checking account…'
    if (isDirty.value) return `${name} ·`
    return name
  })

  function lastProjectStorageKey() {
    return user.value ? `${LAST_PROJECT_KEY}:${user.value.id}` : null
  }

  function markDirty() {
    isDirty.value = true
  }

  function clearDirty() {
    isDirty.value = false
  }

  function setMessage(text: string | null, isError = false) {
    message.value = text
    if (text && !isError) {
      window.setTimeout(() => {
        if (message.value === text) message.value = null
      }, 5000)
    }
  }

  function apiError(err: unknown, fallback: string) {
    const data = err as { data?: { statusMessage?: string }; statusMessage?: string }
    return data.data?.statusMessage ?? data.statusMessage
      ?? (err instanceof Error ? err.message : fallback)
  }

  function requireAuth(action: string): boolean {
    if (!authLoaded.value) {
      setMessage('Checking sign-in…')
      return false
    }
    if (!isLoggedIn.value) {
      setMessage(`Sign in to ${action}.`)
      return false
    }
    return true
  }

  async function refreshProjects() {
    if (!isLoggedIn.value) {
      projects.value = []
      return
    }
    projectsLoading.value = true
    try {
      projects.value = await listAccountProjects()
    } catch (err) {
      setMessage(apiError(err, 'Could not load projects'), true)
    } finally {
      projectsLoading.value = false
    }
  }

  async function toggleMenu() {
    menuOpen.value = !menuOpen.value
    if (menuOpen.value && isLoggedIn.value) {
      await refreshProjects()
    }
  }

  function closeMenu() {
    menuOpen.value = false
    saveAsMode.value = false
  }

  async function buildCurrentProject(name: string): Promise<MusicVisualizerProject | null> {
    const visualizer = options.visualizerRef.value
    if (!visualizer) {
      setMessage('Visualizer is not ready yet — wait a moment and try again.', true)
      return null
    }
    const snapshot = visualizer.getState?.()
    if (!snapshot) {
      setMessage('Visualizer is not ready yet — wait a moment and try again.', true)
      return null
    }
    options.loadSettings(snapshot.settings)
    options.setPreset(snapshot.preset)
    const audio = await visualizer.getAudioBlob()
    return buildProjectFile({
      name: name.trim() || 'Untitled project',
      preset: snapshot.preset,
      settings: snapshot.settings,
      audioBlob: audio?.blob ?? null,
      audioName: audio?.name,
    })
  }

  function rememberProject(id: string) {
    const key = lastProjectStorageKey()
    if (key) localStorage.setItem(key, id)
  }

  async function persistProject(project: MusicVisualizerProject, asNew: boolean) {
    if (asNew || !currentProjectId.value) {
      const meta = await saveProjectToAccount(project)
      currentProjectId.value = meta.id
      projectName.value = meta.name
      savedProjectName.value = meta.name
      rememberProject(meta.id)
      return meta
    }
    const meta = await updateProjectInAccount(currentProjectId.value, project)
    projectName.value = meta.name
    savedProjectName.value = meta.name
    rememberProject(meta.id)
    return meta
  }

  async function renameProjectById(id: string, name: string) {
    if (!requireAuth('rename projects')) return

    const trimmed = name.trim() || 'Untitled project'
    busy.value = true
    setMessage(null)
    try {
      const meta = await renameProjectInAccount(id, trimmed)
      if (currentProjectId.value === id) {
        projectName.value = meta.name
        savedProjectName.value = meta.name
      }
      if (menuOpen.value) await refreshProjects()
      setMessage(`Renamed to “${meta.name}”.`)
    } catch (err) {
      setMessage(apiError(err, 'Could not rename project'), true)
    } finally {
      busy.value = false
    }
  }

  function setDraftProjectName(name: string) {
    projectName.value = name.trim() || 'Untitled project'
    markDirty()
  }

  async function save(asNew = false) {
    if (!requireAuth('save projects')) return
    if (!options.visualizerRef.value) {
      setMessage('Visualizer is not ready yet — wait a moment and try again.', true)
      return
    }

    const forceNew = asNew || saveAsMode.value || !currentProjectId.value
    const name = projectName.value.trim() || 'Untitled project'

    busy.value = true
    setMessage(null)
    try {
      const project = await buildCurrentProject(name)
      if (!project) return

      const meta = await persistProject(project, forceNew)
      clearDirty()
      saveAsMode.value = false

      const audioNote = project.audio ? '' : ' Audio was not embedded.'
      setMessage(`Saved “${meta.name}”.${audioNote}`)

      if (menuOpen.value) await refreshProjects()
    } catch (err) {
      setMessage(apiError(err, 'Could not save project'), true)
    } finally {
      busy.value = false
    }
  }

  function startSaveAs() {
    saveAsMode.value = true
    currentProjectId.value = null
    markDirty()
    menuOpen.value = true
  }

  async function openProject(id: string) {
    if (!requireAuth('open saved projects')) return
    if (isDirty.value && currentProjectId.value !== id) {
      const leave = await confirm('You have unsaved changes. Open another project anyway?')
      if (!leave) return
    }

    busy.value = true
    setMessage(null)
    try {
      const project = await loadProjectFromAccount(id)
      await options.applyLoadedProject(project)
      currentProjectId.value = id
      projectName.value = project.name
      savedProjectName.value = project.name
      clearDirty()
      rememberProject(id)
      setMessage(`Opened “${project.name}”.`)
      closeMenu()
    } catch (err) {
      setMessage(apiError(err, 'Could not open project'), true)
    } finally {
      busy.value = false
    }
  }

  async function removeProject(id: string, name: string) {
    if (!requireAuth('delete projects')) return
    const confirmed = await confirm(`Delete “${name}”? This cannot be undone.`, {
      title: 'Delete project',
      confirmLabel: 'Delete',
      destructive: true,
    })
    if (!confirmed) return

    try {
      await deleteProjectFromAccount(id)
      if (currentProjectId.value === id) {
        currentProjectId.value = null
        markDirty()
      }
      const key = lastProjectStorageKey()
      if (key && localStorage.getItem(key) === id) localStorage.removeItem(key)
      await refreshProjects()
      setMessage(`Deleted “${name}”.`)
    } catch (err) {
      setMessage(apiError(err, 'Could not delete project'), true)
    }
  }

  async function applyDefaultProject() {
    const project = createDefaultProject()
    currentProjectId.value = null
    projectName.value = project.name
    savedProjectName.value = null
    saveAsMode.value = false
    await options.applyLoadedProject(project)
    options.onNewProject?.()
    clearDirty()
  }

  async function createNew() {
    if (isDirty.value) {
      const leave = await confirm('You have unsaved changes. Start a new project anyway?')
      if (!leave) return
    }

    busy.value = true
    setMessage(null)
    try {
      await applyDefaultProject()
      closeMenu()
      setMessage('New project started.')
    } finally {
      busy.value = false
    }
  }

  const studioInitialized = ref(false)

  async function initializeStudio() {
    if (studioInitialized.value || !authLoaded.value) return
    if (!options.visualizerRef.value?.applyProject) return

    studioInitialized.value = true

    if (isLoggedIn.value && user.value) {
      const key = lastProjectStorageKey()
      const id = key ? localStorage.getItem(key) : null
      if (id) {
        try {
          const project = await loadProjectFromAccount(id)
          await options.applyLoadedProject(project)
          currentProjectId.value = id
          projectName.value = project.name
          savedProjectName.value = project.name
          clearDirty()
          setMessage(`Restored “${project.name}”.`)
          return
        } catch {
          if (key) localStorage.removeItem(key)
        }
      }
    }

    await applyDefaultProject()
  }

  function goToLogin() {
    router.push('/login?redirect=/')
  }

  watch(
    () => [authLoaded.value, options.visualizerRef.value] as const,
    async ([loaded]) => {
      if (!loaded) return
      await initializeStudio()
    },
    { immediate: true },
  )

  watch(
    () => authLoaded.value && !isLoggedIn.value,
    async (signedOut) => {
      if (!signedOut) return
      studioInitialized.value = false
      currentProjectId.value = null
      projectName.value = DEFAULT_PROJECT_NAME
      savedProjectName.value = null
      projects.value = []
      menuOpen.value = false
      if (options.visualizerRef.value?.applyProject) {
        await applyDefaultProject()
        studioInitialized.value = true
      }
    },
  )

  return {
    menuOpen,
    projects,
    projectsLoading,
    busy,
    message,
    currentProjectId,
    projectName,
    isDirty,
    saveAsMode,
    currentLabel,
    isLoggedIn,
    authLoaded,
    markDirty,
    toggleMenu,
    closeMenu,
    refreshProjects,
    save,
    renameProjectById,
    setDraftProjectName,
    startSaveAs,
    openProject,
    removeProject,
    createNew,
    goToLogin,
  }
}
