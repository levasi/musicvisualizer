'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useRouter } from 'next/navigation'
import type { MusicVisualizerProject } from '@/types/project'
import type { VisualizerPreset, VisualizerSettings } from '@/types/visualizer'
import { createDefaultProject, DEFAULT_PROJECT_NAME } from '@/utils/defaultProject'
import {
  deleteProjectFromAccount,
  listAccountProjects,
  loadProjectFromAccount,
  renameProjectInAccount,
  saveProjectToAccount,
  updateProjectInAccount,
} from '@/utils/projectAccount'
import { buildProjectFile } from '@/utils/projectFile'
import type { StoredProjectMeta } from '@/utils/projectStore'
import { useAuth } from '@/lib/providers/auth-provider'
import { useConfirmDialog } from '@/lib/providers/confirm-dialog-provider'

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
  visualizerRef: RefObject<VisualizerHandle | null>
  visualizerReady?: boolean
  settings: VisualizerSettings
  loadSettings: (next: VisualizerSettings) => void
  setPreset: (p: VisualizerPreset) => void
  syncVisualizerSettings: () => void
  applyLoadedProject: (project: MusicVisualizerProject) => Promise<void>
  onNewProject?: () => void | Promise<void>
  defaultAudioUrl?: string
}) {
  const router = useRouter()
  const { user, isLoggedIn, loaded: authLoaded } = useAuth()
  const { confirm } = useConfirmDialog()

  const [menuOpen, setMenuOpen] = useState(false)
  const [projects, setProjects] = useState<StoredProjectMeta[]>([])
  const [projectsLoading, setProjectsLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessageState] = useState<string | null>(null)

  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null)
  const [projectName, setProjectName] = useState(DEFAULT_PROJECT_NAME)
  const [savedProjectName, setSavedProjectName] = useState<string | null>(null)
  const [isDirty, setIsDirty] = useState(false)
  const [saveAsMode, setSaveAsMode] = useState(false)

  const studioInitialized = useRef(false)

  const currentLabel = useMemo(() => {
    const name = projectName.trim() || 'Untitled project'
    if (!authLoaded) return 'Checking account…'
    if (isDirty) return `${name} ·`
    return name
  }, [projectName, authLoaded, isDirty])

  const lastProjectStorageKey = useCallback(() => {
    return user ? `${LAST_PROJECT_KEY}:${user.id}` : null
  }, [user])

  const markDirty = useCallback(() => {
    setIsDirty(true)
  }, [])

  const clearDirty = useCallback(() => {
    setIsDirty(false)
  }, [])

  const setMessage = useCallback((text: string | null, isError = false) => {
    setMessageState(text)
    if (text && !isError) {
      window.setTimeout(() => {
        setMessageState((current) => (current === text ? null : current))
      }, 5000)
    }
  }, [])

  const apiError = useCallback((err: unknown, fallback: string) => {
    const data = err as { data?: { statusMessage?: string }; statusMessage?: string }
    return (
      data.data?.statusMessage ??
      data.statusMessage ??
      (err instanceof Error ? err.message : fallback)
    )
  }, [])

  const requireAuth = useCallback(
    (action: string): boolean => {
      if (!authLoaded) {
        setMessage('Checking sign-in…')
        return false
      }
      if (!isLoggedIn) {
        setMessage(`Sign in to ${action}.`)
        return false
      }
      return true
    },
    [authLoaded, isLoggedIn, setMessage],
  )

  const refreshProjects = useCallback(async () => {
    if (!isLoggedIn) {
      setProjects([])
      return
    }
    setProjectsLoading(true)
    try {
      setProjects(await listAccountProjects())
    } catch (err) {
      setMessage(apiError(err, 'Could not load projects'), true)
    } finally {
      setProjectsLoading(false)
    }
  }, [isLoggedIn, apiError, setMessage])

  const toggleMenu = useCallback(async () => {
    setMenuOpen((open) => {
      const next = !open
      if (next && isLoggedIn) {
        void refreshProjects()
      }
      return next
    })
  }, [isLoggedIn, refreshProjects])

  const closeMenu = useCallback(() => {
    setMenuOpen(false)
    setSaveAsMode(false)
  }, [])

  const buildCurrentProject = useCallback(
    async (name: string): Promise<MusicVisualizerProject | null> => {
      const visualizer = options.visualizerRef.current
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
    },
    [options, setMessage],
  )

  const rememberProject = useCallback(
    (id: string) => {
      const key = lastProjectStorageKey()
      if (key) localStorage.setItem(key, id)
    },
    [lastProjectStorageKey],
  )

  const persistProject = useCallback(
    async (project: MusicVisualizerProject, asNew: boolean) => {
      if (asNew || !currentProjectId) {
        const meta = await saveProjectToAccount(project)
        setCurrentProjectId(meta.id)
        setProjectName(meta.name)
        setSavedProjectName(meta.name)
        rememberProject(meta.id)
        return meta
      }
      const meta = await updateProjectInAccount(currentProjectId, project)
      setProjectName(meta.name)
      setSavedProjectName(meta.name)
      rememberProject(meta.id)
      return meta
    },
    [currentProjectId, rememberProject],
  )

  const renameProjectById = useCallback(
    async (id: string, name: string) => {
      if (!requireAuth('rename projects')) return

      const trimmed = name.trim() || 'Untitled project'
      setBusy(true)
      setMessage(null)
      try {
        const meta = await renameProjectInAccount(id, trimmed)
        if (currentProjectId === id) {
          setProjectName(meta.name)
          setSavedProjectName(meta.name)
        }
        if (menuOpen) await refreshProjects()
        setMessage(`Renamed to “${meta.name}”.`)
      } catch (err) {
        setMessage(apiError(err, 'Could not rename project'), true)
      } finally {
        setBusy(false)
      }
    },
    [
      requireAuth,
      currentProjectId,
      menuOpen,
      refreshProjects,
      setMessage,
      apiError,
    ],
  )

  const setDraftProjectName = useCallback(
    (name: string) => {
      setProjectName(name.trim() || 'Untitled project')
      markDirty()
    },
    [markDirty],
  )

  const save = useCallback(
    async (asNew = false) => {
      if (!requireAuth('save projects')) return
      if (!options.visualizerRef.current) {
        setMessage('Visualizer is not ready yet — wait a moment and try again.', true)
        return
      }

      const forceNew = asNew || saveAsMode || !currentProjectId
      const name = projectName.trim() || 'Untitled project'

      setBusy(true)
      setMessage(null)
      try {
        const project = await buildCurrentProject(name)
        if (!project) return

        const meta = await persistProject(project, forceNew)
        clearDirty()
        setSaveAsMode(false)

        const audioNote = project.audio ? '' : ' Audio was not embedded.'
        setMessage(`Saved “${meta.name}”.${audioNote}`)

        if (menuOpen) await refreshProjects()
      } catch (err) {
        setMessage(apiError(err, 'Could not save project'), true)
      } finally {
        setBusy(false)
      }
    },
    [
      requireAuth,
      options.visualizerRef,
      saveAsMode,
      currentProjectId,
      projectName,
      buildCurrentProject,
      persistProject,
      clearDirty,
      menuOpen,
      refreshProjects,
      setMessage,
      apiError,
    ],
  )

  const startSaveAs = useCallback(() => {
    setSaveAsMode(true)
    setCurrentProjectId(null)
    markDirty()
    setMenuOpen(true)
  }, [markDirty])

  const openProject = useCallback(
    async (id: string) => {
      if (!requireAuth('open saved projects')) return
      if (isDirty && currentProjectId !== id) {
        const leave = await confirm('You have unsaved changes. Open another project anyway?')
        if (!leave) return
      }

      setBusy(true)
      setMessage(null)
      try {
        const project = await loadProjectFromAccount(id)
        await options.applyLoadedProject(project)
        setCurrentProjectId(id)
        setProjectName(project.name)
        setSavedProjectName(project.name)
        clearDirty()
        rememberProject(id)
        setMessage(`Opened “${project.name}”.`)
        closeMenu()
      } catch (err) {
        setMessage(apiError(err, 'Could not open project'), true)
      } finally {
        setBusy(false)
      }
    },
    [
      requireAuth,
      isDirty,
      currentProjectId,
      confirm,
      options,
      clearDirty,
      rememberProject,
      closeMenu,
      setMessage,
      apiError,
    ],
  )

  const removeProject = useCallback(
    async (id: string, name: string) => {
      if (!requireAuth('delete projects')) return
      const confirmed = await confirm(`Delete “${name}”? This cannot be undone.`, {
        title: 'Delete project',
        confirmLabel: 'Delete',
        destructive: true,
      })
      if (!confirmed) return

      try {
        await deleteProjectFromAccount(id)
        if (currentProjectId === id) {
          setCurrentProjectId(null)
          markDirty()
        }
        const key = lastProjectStorageKey()
        if (key && localStorage.getItem(key) === id) localStorage.removeItem(key)
        await refreshProjects()
        setMessage(`Deleted “${name}”.`)
      } catch (err) {
        setMessage(apiError(err, 'Could not delete project'), true)
      }
    },
    [
      requireAuth,
      confirm,
      currentProjectId,
      markDirty,
      lastProjectStorageKey,
      refreshProjects,
      setMessage,
      apiError,
    ],
  )

  const applyDefaultProject = useCallback(async () => {
    const project = createDefaultProject()
    setCurrentProjectId(null)
    setProjectName(project.name)
    setSavedProjectName(null)
    setSaveAsMode(false)
    await options.applyLoadedProject(project)
    await options.onNewProject?.()
    clearDirty()
  }, [options, clearDirty])

  const createNew = useCallback(async () => {
    if (isDirty) {
      const leave = await confirm('You have unsaved changes. Start a new project anyway?')
      if (!leave) return
    }

    setBusy(true)
    setMessage(null)
    try {
      await applyDefaultProject()
      closeMenu()
      setMessage('New project started.')
    } finally {
      setBusy(false)
    }
  }, [isDirty, confirm, applyDefaultProject, closeMenu, setMessage])

  const initializeStudio = useCallback(async () => {
    if (studioInitialized.current || !authLoaded) return
    if (!options.visualizerRef.current?.applyProject) return

    studioInitialized.current = true

    if (isLoggedIn && user) {
      const key = lastProjectStorageKey()
      const id = key ? localStorage.getItem(key) : null
      if (id) {
        try {
          const project = await loadProjectFromAccount(id)
          await options.applyLoadedProject(project)
          setCurrentProjectId(id)
          setProjectName(project.name)
          setSavedProjectName(project.name)
          clearDirty()
          setMessage(`Restored “${project.name}”.`)
          return
        } catch {
          if (key) localStorage.removeItem(key)
        }
      }
    }

    await applyDefaultProject()
  }, [
    authLoaded,
    options,
    isLoggedIn,
    user,
    lastProjectStorageKey,
    clearDirty,
    setMessage,
    applyDefaultProject,
  ])

  const goToLogin = useCallback(() => {
    router.push('/login?redirect=/')
  }, [router])

  useEffect(() => {
    if (!authLoaded || !options.visualizerReady) return
    void initializeStudio()
  }, [authLoaded, options.visualizerReady, initializeStudio])

  useEffect(() => {
    if (!authLoaded || isLoggedIn) return

    studioInitialized.current = false
    setCurrentProjectId(null)
    setProjectName(DEFAULT_PROJECT_NAME)
    setSavedProjectName(null)
    setProjects([])
    setMenuOpen(false)

    if (options.visualizerRef.current?.applyProject) {
      void applyDefaultProject().then(() => {
        studioInitialized.current = true
      })
    }
  }, [authLoaded, isLoggedIn, applyDefaultProject, options.visualizerRef])

  return {
    menuOpen,
    setMenuOpen,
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
