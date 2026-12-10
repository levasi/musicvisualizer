'use client'

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { MusicVisualizerProject } from '@/types/project'
import type { VisualizerPreset, VisualizerSettings } from '@/types/visualizer'
import { DEFAULT_PROJECT_NAME, createEmptyProject, isBlankStudioProject } from '@/utils/defaultProject'
import {
  deleteProjectFromAccount,
  listAccountProjects,
  listAccountTemplates,
  loadProjectFromAccount,
  loadAccountEntry,
  renameProjectInAccount,
  saveProjectToAccount,
  saveTemplateToAccount,
  updateProjectInAccount,
} from '@/utils/projectAccount'
import { buildProjectFile, mergeProjectSettings } from '@/utils/projectFile'
import { normalizeVisualizerSettings, mergeLayerTransformsForSave } from '@/utils/projectSettings'
import { resolveSettingsAssets } from '@/utils/projectAssets'
import { stripLayerSelection } from '@/utils/settingsSelection'
import type { StoredProjectMeta } from '@/utils/projectStore'
import { buildTemplateDefinition, downloadTemplateJson } from '@/utils/templateExport'
import type { TemplateCategory, PublishTemplateCatalog } from '@/types/template'
import {
  catalogMetaToPublishCatalog,
  fetchBuiltinCatalog,
  listCatalogTemplates,
  loadBuiltinTemplateForEdit,
  loadCatalogTemplate,
  updateBuiltinTemplate,
  updateCatalogTemplate,
} from '@/utils/catalogTemplates'
import { createProjectFromTemplate, getStudioTemplate, resolveDefaultEditorTemplateId } from '@/utils/templates'
import { editorLoginRedirect, syncEditorProjectUrl } from '@/utils/editorUrl'
import { saveSignInDraft, takeSignInDraft } from '@/utils/signInDraftStore'
import {
  duplicateProjectNameMessage,
  findDuplicateProjectName,
  suggestUniqueProjectName,
} from '@/utils/projectName'
import { useAuth } from '@/lib/providers/auth-provider'
import { useAuthUi } from '@/lib/providers/auth-ui-provider'
import { useConfirmDialog } from '@/lib/providers/confirm-dialog-provider'
import { useDuplicateProjectNameDialog } from '@/lib/providers/duplicate-project-name-provider'
import { useNamePromptDialog } from '@/lib/providers/name-prompt-provider'

const LAST_PROJECT_KEY = 'mv-last-project-id'

function captureProjectSnapshot(preset: VisualizerPreset, settings: VisualizerSettings): string {
  return JSON.stringify({
    preset,
    // Selection is editor UI state — never marks the project dirty.
    settings: stripLayerSelection(normalizeVisualizerSettings(settings)),
  })
}

type VisualizerHandle = {
  getAudioBlob: () => Promise<{ blob: Blob; name: string } | null>
  getState?: () => { preset: VisualizerPreset; settings: VisualizerSettings }
  applyProject: (project: MusicVisualizerProject) => Promise<void>
  setPreset: (p: VisualizerPreset) => void
  updateSettings: (s: Partial<VisualizerSettings>) => void
  loadSettings: (s: VisualizerSettings) => void
  loadFile?: (file: File) => Promise<void>
}

type GalleryEditTarget =
  | { kind: 'catalog'; id: string; catalog: PublishTemplateCatalog }
  | { kind: 'builtin'; id: string; catalog: PublishTemplateCatalog }

/** A template a new name could collide with, plus what overwriting it needs. */
type KnownTemplate = StoredProjectMeta & {
  source: 'catalog' | 'builtin'
  /** Existing catalog details to keep on overwrite (null when the template has none). */
  catalog: PublishTemplateCatalog | null
}

export function useStudioProjects(options: {
  visualizerRef: RefObject<VisualizerHandle | null>
  visualizerReady?: boolean
  /** React settings state — canonical at save time (after render). */
  settings: VisualizerSettings
  /** Sync ref snapshot; used only if settings lag during rapid edits. */
  getSettings: () => VisualizerSettings
  preset: VisualizerPreset
  loadSettings: (next: VisualizerSettings) => void
  setPreset: (p: VisualizerPreset) => void
  applyLoadedProject: (project: MusicVisualizerProject) => Promise<void>
  onNewProject?: () => void | Promise<void>
  defaultAudioUrl?: string
  /** When set, skip restoring the last saved project and load this template instead */
  initialTemplateId?: string | null
  /** When set, load this saved account project or template */
  initialProjectId?: string | null
  /** When set, load a published catalog template (public gallery) */
  initialCatalogId?: string | null
  /** When true, open in gallery template edit mode (admin save overwrites the source template) */
  initialEditTemplate?: boolean
}) {
  const { user, isLoggedIn, loaded: authLoaded } = useAuth()
  const { openLogin, setBeforeSignIn } = useAuthUi()
  const { confirm } = useConfirmDialog()
  const { ask: askDuplicateProjectName } = useDuplicateProjectNameDialog()
  const { ask: askName } = useNamePromptDialog()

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
  const [sourceTemplateId, setSourceTemplateId] = useState<string | null>(null)
  const [currentKind, setCurrentKind] = useState<'project' | 'template'>('project')
  const [galleryEditTarget, setGalleryEditTarget] = useState<GalleryEditTarget | null>(null)

  const studioInitialized = useRef(false)
  const studioInitInFlight = useRef(false)
  const loadedProjectIdRef = useRef<string | null>(null)
  const cleanSnapshotRef = useRef<string | null>(null)
  const [studioReady, setStudioReady] = useState(false)
  const [baselineSettings, setBaselineSettings] = useState<VisualizerSettings | null>(null)
  const optionsRef = useRef(options)
  optionsRef.current = options

  const lastProjectStorageKey = useCallback(() => {
    return user ? `${LAST_PROJECT_KEY}:${user.id}` : null
  }, [user])

  const syncCleanSnapshot = useCallback((preset?: VisualizerPreset, settings?: VisualizerSettings) => {
    const { preset: currentPreset, getSettings } = optionsRef.current
    const resolvedSettings = normalizeVisualizerSettings(settings ?? getSettings())
    cleanSnapshotRef.current = captureProjectSnapshot(
      preset ?? currentPreset,
      resolvedSettings,
    )
    setBaselineSettings(resolvedSettings)
    setIsDirty(false)
  }, [])

  const markDirty = useCallback(() => {
    setIsDirty(true)
  }, [])

  const noteSettingsChange = useCallback((next: VisualizerSettings) => {
    const { preset } = optionsRef.current
    const snapshot = captureProjectSnapshot(preset, next)
    setIsDirty(cleanSnapshotRef.current === null || snapshot !== cleanSnapshotRef.current)
  }, [])

  const applySavedProjectState = useCallback(
    (project: MusicVisualizerProject) => {
      const resolved = resolveSettingsAssets(project.settings, project.assets ?? {})
      optionsRef.current.loadSettings(resolved)
      optionsRef.current.setPreset(project.preset)
      const visualizer = optionsRef.current.visualizerRef.current
      visualizer?.setPreset(project.preset)
      visualizer?.loadSettings(resolved)
      const normalized = normalizeVisualizerSettings(resolved)
      cleanSnapshotRef.current = captureProjectSnapshot(project.preset, normalized)
      setBaselineSettings(normalized)
      setIsDirty(false)
    },
    [],
  )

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

  const resolveSettingsForSave = useCallback((): VisualizerSettings => {
    return normalizeVisualizerSettings(optionsRef.current.getSettings())
  }, [])

  const buildCurrentProject = useCallback(
    async (name: string): Promise<MusicVisualizerProject | null> => {
      const visualizer = optionsRef.current.visualizerRef.current
      if (!visualizer) {
        setMessage('Visualizer is not ready yet — wait a moment and try again.', true)
        return null
      }

      const { preset } = optionsRef.current
      const visualizerSnapshot = visualizer.getState?.()
      let editorSettings = resolveSettingsForSave()
      if (visualizerSnapshot?.settings) {
        editorSettings = mergeLayerTransformsForSave(editorSettings, visualizerSnapshot.settings)
      }
      const audio = await visualizer.getAudioBlob()
      return buildProjectFile({
        name: name.trim() || 'Untitled project',
        preset,
        settings: editorSettings,
        audioBlob: audio?.blob ?? null,
        audioName: audio?.name,
      })
    },
    [resolveSettingsForSave, setMessage],
  )

  const rememberProject = useCallback(
    (id: string) => {
      const key = lastProjectStorageKey()
      if (key) localStorage.setItem(key, id)
    },
    [lastProjectStorageKey],
  )

  const loadKnownProjects = useCallback(async () => {
    let knownProjects = projects.filter((entry) => (entry.kind ?? 'project') === 'project')
    if (knownProjects.length === 0) {
      try {
        knownProjects = (await listAccountProjects()).filter(
          (entry) => (entry.kind ?? 'project') === 'project',
        )
      } catch {
        // Server enforces uniqueness if the list could not be loaded.
      }
    }
    return knownProjects
  }, [projects])

  /**
   * Every template a new one could collide with by name: published catalog
   * templates, the user's own templates, and visible built-ins. Each entry
   * remembers how to overwrite it and which catalog details to keep.
   */
  const loadKnownTemplates = useCallback(async (): Promise<KnownTemplate[]> => {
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
  }, [])

  const persistProject = useCallback(
    async (
      project: MusicVisualizerProject,
      asNew: boolean,
      options?: { overwriteId?: string | null },
    ) => {
      const saveOptions = {
        kind: currentKind,
        sourceTemplateId,
      }
      const existingId =
        options?.overwriteId ?? (asNew ? null : (currentProjectId ?? loadedProjectIdRef.current))

      if (saveOptions.kind === 'project' && !options?.overwriteId) {
        const knownProjects = await loadKnownProjects()
        const duplicate = findDuplicateProjectName(knownProjects, project.name, {
          excludeId: existingId,
        })
        if (duplicate) {
          throw new Error(duplicateProjectNameMessage(project.name))
        }
      }

      if (!existingId) {
        const meta = await saveProjectToAccount(project, saveOptions)
        setCurrentProjectId(meta.id)
        loadedProjectIdRef.current = meta.id
        setProjectName(meta.name)
        setSavedProjectName(meta.name)
        setCurrentKind(meta.kind ?? 'project')
        rememberProject(meta.id)
        syncEditorProjectUrl(meta.id)
        return meta
      }
      const meta = await updateProjectInAccount(existingId, project, saveOptions)
      setCurrentProjectId(existingId)
      loadedProjectIdRef.current = existingId
      setProjectName(meta.name)
      setSavedProjectName(meta.name)
      setCurrentKind(meta.kind ?? 'project')
      rememberProject(existingId)
      syncEditorProjectUrl(existingId)
      return meta
    },
    [currentProjectId, currentKind, loadKnownProjects, rememberProject, sourceTemplateId],
  )

  const renameProjectById = useCallback(
    async (id: string, name: string) => {
      if (!requireAuth('rename projects')) return

      const trimmed = name.trim() || 'Untitled project'
      setBusy(true)
      setMessage(null)
      try {
        const knownProjects = await loadKnownProjects()
        const duplicate = findDuplicateProjectName(knownProjects, trimmed, { excludeId: id })
        if (duplicate) {
          setMessage(duplicateProjectNameMessage(trimmed), true)
          return
        }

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
      loadKnownProjects,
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
      if (!studioReady) {
        setMessage('Project is still loading — wait a moment and try again.', true)
        return
      }
      if (!options.visualizerRef.current) {
        setMessage('Visualizer is not ready yet — wait a moment and try again.', true)
        return
      }

      const forceNew = asNew || saveAsMode
      // No-op when nothing changed (⌘S / Save should not hit the network).
      if (!isDirty && !forceNew) return

      let name = projectName.trim() || 'Untitled project'

      setBusy(true)
      setMessage(null)
      try {
        let overwriteId: string | undefined

        if (currentKind === 'project') {
          const knownProjects = await loadKnownProjects()

          while (true) {
            const existingId = forceNew ? null : (currentProjectId ?? loadedProjectIdRef.current)
            const duplicate = findDuplicateProjectName(knownProjects, name, { excludeId: existingId })
            if (!duplicate) break

            const resolution = await askDuplicateProjectName({
              proposedName: name,
              existingName: duplicate.name,
              suggestedName: suggestUniqueProjectName(knownProjects, name, { excludeId: existingId }),
            })

            if (resolution.action === 'cancel') return
            if (resolution.action === 'overwrite') {
              overwriteId = duplicate.id
              break
            }
            name = resolution.name
            setProjectName(name)
          }
        }

        const project = await buildCurrentProject(name)
        if (!project) {
          setMessage('Could not build project — wait for the editor to finish loading.', true)
          return
        }

        const meta = await persistProject(project, forceNew && !overwriteId, { overwriteId })
        applySavedProjectState(project)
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
      isDirty,
      projectName,
      studioReady,
      currentKind,
      currentProjectId,
      loadKnownProjects,
      askDuplicateProjectName,
      buildCurrentProject,
      persistProject,
      applySavedProjectState,
      menuOpen,
      refreshProjects,
      setMessage,
      apiError,
    ],
  )

  const saveAsTemplate = useCallback(async () => {
    if (!requireAuth('save templates')) return
    if (!options.visualizerRef.current) {
      setMessage('Visualizer is not ready yet — wait a moment and try again.', true)
      return
    }

    const namePrompt = await askName({
      title: 'Save as template',
      description: 'Choose a name for the homepage catalog template.',
      label: 'Template name',
      confirmLabel: 'Save template',
      defaultValue: projectName.trim() || 'Untitled template',
      placeholder: 'Untitled template',
    })
    if (namePrompt.action === 'cancel') return

    let name = namePrompt.name
    const catalogDefaults: PublishTemplateCatalog = {
      description: `Template based on ${name}`,
      category: 'minimal',
      tags: ['Custom'],
      gradientClass: 'bg-gradient-to-br from-violet-900/80 via-indigo-950 to-[#050508]',
      badge: 'new',
    }

    setBusy(true)
    setMessage(null)
    try {
      const knownTemplates = await loadKnownTemplates()
      let overwriteTarget: KnownTemplate | undefined

      while (true) {
        const duplicate = findDuplicateProjectName(knownTemplates, name, { kind: 'template' })
        if (!duplicate) break

        const resolution = await askDuplicateProjectName({
          proposedName: name,
          existingName: duplicate.name,
          suggestedName: suggestUniqueProjectName(knownTemplates, name, { kind: 'template' }),
          entity: 'template',
        })

        if (resolution.action === 'cancel') return
        if (resolution.action === 'overwrite') {
          overwriteTarget = knownTemplates.find((entry) => entry.id === duplicate.id)
          break
        }
        name = resolution.name
        catalogDefaults.description = `Template based on ${name}`
      }

      const project = await buildCurrentProject(name)
      if (!project) return
      const stripped = { ...project, audio: null }

      if (overwriteTarget?.source === 'builtin') {
        // Built-ins live in content/templates; keep their catalog details and swap the visuals.
        const catalog = overwriteTarget.catalog ?? catalogDefaults
        const definition = buildTemplateDefinition(
          { id: overwriteTarget.id, name: overwriteTarget.name, ...catalog },
          stripped,
        )
        await updateBuiltinTemplate(overwriteTarget.id, definition)
        setProjectName(overwriteTarget.name)
        setSavedProjectName(overwriteTarget.name)
        applySavedProjectState(stripped)
        setSaveAsMode(false)
        setMessage(
          `Updated template “${overwriteTarget.name}”. Commit content/templates/${overwriteTarget.id}.json to deploy.`,
        )
        if (menuOpen) await refreshProjects()
        return
      }

      const meta = overwriteTarget
        ? (
            await updateCatalogTemplate(
              overwriteTarget.id,
              stripped,
              overwriteTarget.catalog ?? catalogDefaults,
            )
          ).template
        : await saveTemplateToAccount(stripped, {
            sourceTemplateId,
            catalog: catalogDefaults,
          })

      setCurrentProjectId(meta.id)
      setProjectName(meta.name)
      setSavedProjectName(meta.name)
      setCurrentKind('template')
      applySavedProjectState(stripped)
      setSaveAsMode(false)
      rememberProject(meta.id)
      setMessage(
        overwriteTarget
          ? `Updated catalog template “${meta.name}”.`
          : `Published “${meta.name}” to the homepage catalog.`,
      )
      if (menuOpen) await refreshProjects()
    } catch (err) {
      setMessage(apiError(err, 'Could not save template'), true)
    } finally {
      setBusy(false)
    }
  }, [
    requireAuth,
    options.visualizerRef,
    askName,
    projectName,
    loadKnownTemplates,
    askDuplicateProjectName,
    buildCurrentProject,
    sourceTemplateId,
    applySavedProjectState,
    rememberProject,
    menuOpen,
    refreshProjects,
    setMessage,
    apiError,
  ])

  const saveGalleryTemplate = useCallback(async () => {
    if (!requireAuth('save templates')) return
    if (!galleryEditTarget) return
    if (!isDirty) return
    if (!options.visualizerRef.current) {
      setMessage('Visualizer is not ready yet — wait a moment and try again.', true)
      return
    }

    const name = projectName.trim() || 'Untitled template'
    setBusy(true)
    setMessage(null)
    try {
      const project = await buildCurrentProject(name)
      if (!project) return
      const stripped = { ...project, audio: null }

      if (galleryEditTarget.kind === 'catalog') {
        await updateCatalogTemplate(galleryEditTarget.id, stripped, galleryEditTarget.catalog)
        setCurrentProjectId(galleryEditTarget.id)
        loadedProjectIdRef.current = galleryEditTarget.id
        setProjectName(name)
        setSavedProjectName(name)
        setCurrentKind('template')
        applySavedProjectState(stripped)
        syncEditorProjectUrl(null, null, galleryEditTarget.id, true)
        syncCleanSnapshot(stripped.preset, mergeProjectSettings(stripped))
        setMessage(`Updated template “${name}”.`)
      } else {
        const definition = buildTemplateDefinition(
          {
            id: galleryEditTarget.id,
            name,
            description: galleryEditTarget.catalog.description,
            category: galleryEditTarget.catalog.category,
            tags: galleryEditTarget.catalog.tags,
            gradientClass: galleryEditTarget.catalog.gradientClass,
            badge: galleryEditTarget.catalog.badge,
            author: galleryEditTarget.catalog.author,
          },
          stripped,
        )
        await updateBuiltinTemplate(galleryEditTarget.id, definition)
        setProjectName(name)
        setSavedProjectName(name)
        applySavedProjectState(stripped)
        syncEditorProjectUrl(null, galleryEditTarget.id, null, true)
        syncCleanSnapshot(stripped.preset, mergeProjectSettings(stripped))
        setMessage(`Updated template “${name}”. Commit content/templates/${galleryEditTarget.id}.json to deploy.`)
      }
    } catch (err) {
      setMessage(apiError(err, 'Could not save template'), true)
    } finally {
      setBusy(false)
    }
  }, [
    requireAuth,
    galleryEditTarget,
    isDirty,
    options.visualizerRef,
    projectName,
    buildCurrentProject,
    applySavedProjectState,
    syncCleanSnapshot,
    setMessage,
    apiError,
  ])

  const exportTemplateJson = useCallback(
    async (catalog: {
      id: string
      description: string
      category: TemplateCategory
      tags: string[]
      gradientClass: string
      badge?: 'popular' | 'new' | 'hot'
      author?: string
    }) => {
      const project = await buildCurrentProject(projectName)
      if (!project) return
      const definition = buildTemplateDefinition(
        {
          id: catalog.id,
          name: projectName.trim() || catalog.id,
          description: catalog.description,
          category: catalog.category,
          tags: catalog.tags,
          gradientClass: catalog.gradientClass,
          badge: catalog.badge,
          author: catalog.author,
        },
        { ...project, audio: null },
      )
      downloadTemplateJson(definition)
      setMessage(`Exported template JSON for “${definition.name}”.`)
    },
    [buildCurrentProject, projectName, setMessage],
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
        loadedProjectIdRef.current = id
        setProjectName(project.name)
        setSavedProjectName(project.name)
        setSourceTemplateId(null)
        setCurrentKind('project')
        setGalleryEditTarget(null)
        syncCleanSnapshot(project.preset, mergeProjectSettings(project))
        rememberProject(id)
        syncEditorProjectUrl(id)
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
      syncCleanSnapshot,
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

  const applyDefaultProject = useCallback(async (templateId?: string | null) => {
    const resolvedTemplateId = resolveDefaultEditorTemplateId(templateId)
    // Prefer the bundled template — avoids a multi‑MB catalog round-trip on editor open.
    // Yield so soft-nav from a gallery card can tear down listing WebGL before we mount
    // the editor canvas (admin edit already waits on a fetch, which masks this race).
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        window.setTimeout(resolve, 50)
      })
    })
    const project = createProjectFromTemplate(resolvedTemplateId)
    setCurrentProjectId(null)
    loadedProjectIdRef.current = null
    setProjectName(project.name)
    setSavedProjectName(null)
    setSaveAsMode(false)
    setSourceTemplateId(resolvedTemplateId)
    setCurrentKind('project')
    setGalleryEditTarget(null)
    syncEditorProjectUrl(null, resolvedTemplateId)
    await optionsRef.current.applyLoadedProject(project)
    syncCleanSnapshot(project.preset, mergeProjectSettings(project))
  }, [syncCleanSnapshot])

  const createNew = useCallback(async () => {
    if (isDirty) {
      const leave = await confirm('You have unsaved changes. Start a new project anyway?')
      if (!leave) return
    }

    setBusy(true)
    setMessage(null)
    try {
      const key = lastProjectStorageKey()
      if (key) localStorage.removeItem(key)
      const project = createEmptyProject()
      setCurrentProjectId(null)
      loadedProjectIdRef.current = null
      setProjectName(project.name)
      setSavedProjectName(null)
      setSaveAsMode(false)
      setSourceTemplateId(null)
      setCurrentKind('project')
      setGalleryEditTarget(null)
      syncEditorProjectUrl(null, null)
      await optionsRef.current.applyLoadedProject(project)
      await optionsRef.current.onNewProject?.()
      syncCleanSnapshot(project.preset, mergeProjectSettings(project))
      closeMenu()
      setMessage('New project started.')
    } finally {
      setBusy(false)
    }
  }, [isDirty, confirm, applyDefaultProject, closeMenu, setMessage, lastProjectStorageKey])

  const initializeStudio = useCallback(async () => {
    if (studioInitialized.current || studioInitInFlight.current || !authLoaded) return
    if (!optionsRef.current.visualizerRef.current?.applyProject) return

    studioInitInFlight.current = true
    try {
      const pendingTemplateId = optionsRef.current.initialTemplateId
      const pendingProjectId = optionsRef.current.initialProjectId
      const pendingCatalogId = optionsRef.current.initialCatalogId

      // Unsaved work stashed right before the Google sign-in redirect wins
      // over whatever the URL would otherwise load.
      const draft = await takeSignInDraft(window.location.pathname)
      if (draft) {
        try {
          const { project } = draft
          await optionsRef.current.applyLoadedProject(project)
          setCurrentProjectId(null)
          loadedProjectIdRef.current = null
          setProjectName(project.name)
          setSavedProjectName(null)
          setSaveAsMode(false)
          setSourceTemplateId(draft.sourceTemplateId)
          setCurrentKind('project')
          setGalleryEditTarget(null)
          syncEditorProjectUrl(null, draft.sourceTemplateId)
          syncCleanSnapshot(project.preset, mergeProjectSettings(project))
          // Nothing of this is in the account yet — no clean snapshot, so later
          // settings ticks keep it dirty instead of matching the restored state.
          cleanSnapshotRef.current = null
          setIsDirty(true)
          setMessage(`Restored your unsaved project “${project.name}”.`)
          studioInitialized.current = true
          return
        } catch {
          setMessage('Could not restore your unsaved project.', true)
        }
      }

      if (pendingCatalogId) {
        try {
          const { project, template } = await loadCatalogTemplate(pendingCatalogId)
          await optionsRef.current.applyLoadedProject(project)
          const editTemplate = Boolean(optionsRef.current.initialEditTemplate)
          if (editTemplate) {
            setGalleryEditTarget({
              kind: 'catalog',
              id: pendingCatalogId,
              catalog: catalogMetaToPublishCatalog(template),
            })
            setCurrentProjectId(pendingCatalogId)
            loadedProjectIdRef.current = pendingCatalogId
            setProjectName(project.name)
            setSavedProjectName(project.name)
            setSourceTemplateId(null)
            setCurrentKind('template')
            syncEditorProjectUrl(null, null, pendingCatalogId, true)
          } else {
            setCurrentProjectId(null)
            loadedProjectIdRef.current = null
            setProjectName(project.name)
            setSavedProjectName(null)
            setSourceTemplateId(null)
            setCurrentKind('project')
            setGalleryEditTarget(null)
            syncEditorProjectUrl(null, null, pendingCatalogId)
          }
          syncCleanSnapshot(project.preset, mergeProjectSettings(project))
          setMessage(`Opened “${project.name}”.`)
          studioInitialized.current = true
          return
        } catch {
          setMessage('Could not open the requested template.', true)
        }
      }

      if (pendingTemplateId && optionsRef.current.initialEditTemplate) {
        try {
          const { project, definition } = await loadBuiltinTemplateForEdit(pendingTemplateId)
          await optionsRef.current.applyLoadedProject(project)
          setGalleryEditTarget({
            kind: 'builtin',
            id: pendingTemplateId,
            catalog: {
              description: definition.description,
              category: definition.category,
              tags: definition.tags,
              gradientClass:
                definition.preview.gradientClass ??
                getStudioTemplate(pendingTemplateId).previewClass,
              ...(definition.badge ? { badge: definition.badge } : {}),
              ...(definition.author ? { author: definition.author } : {}),
            },
          })
          setCurrentProjectId(null)
          loadedProjectIdRef.current = null
          setProjectName(project.name)
          setSavedProjectName(project.name)
          setSourceTemplateId(pendingTemplateId)
          setCurrentKind('template')
          syncEditorProjectUrl(null, pendingTemplateId, null, true)
          syncCleanSnapshot(project.preset, mergeProjectSettings(project))
          setMessage(`Editing template “${project.name}”.`)
          studioInitialized.current = true
          return
        } catch {
          setMessage('Could not open the requested template.', true)
        }
      }

      if (pendingProjectId && isLoggedIn) {
        try {
          const { project, meta } = await loadAccountEntry(pendingProjectId)
          await optionsRef.current.applyLoadedProject(project)
          setCurrentProjectId(meta.id)
          loadedProjectIdRef.current = meta.id
          setProjectName(project.name)
          setSavedProjectName(project.name)
          setSourceTemplateId(meta.sourceTemplateId ?? null)
          setCurrentKind(meta.kind === 'template' ? 'template' : 'project')
          syncEditorProjectUrl(meta.id)
          syncCleanSnapshot(project.preset, mergeProjectSettings(project))
          setMessage(`Opened “${project.name}”.`)
          studioInitialized.current = true
          return
        } catch {
          setMessage('Could not open the requested project.', true)
        }
      }

      if (!pendingTemplateId && !pendingProjectId && isLoggedIn && user) {
        const key = lastProjectStorageKey()
        const id = key ? localStorage.getItem(key) : null
        if (id) {
          try {
            const project = await loadProjectFromAccount(id)
            if (!isBlankStudioProject(project)) {
              await optionsRef.current.applyLoadedProject(project)
              setCurrentProjectId(id)
              loadedProjectIdRef.current = id
              setProjectName(project.name)
              setSavedProjectName(project.name)
              setSourceTemplateId(null)
              setCurrentKind('project')
              syncEditorProjectUrl(id)
              syncCleanSnapshot(project.preset, mergeProjectSettings(project))
              setMessage(`Restored “${project.name}”.`)
              studioInitialized.current = true
              return
            }
            if (key) localStorage.removeItem(key)
          } catch {
            if (key) localStorage.removeItem(key)
          }
        }
      }

      await applyDefaultProject(pendingTemplateId)
      studioInitialized.current = true
    } finally {
      studioInitInFlight.current = false
      setStudioReady(true)
    }
  }, [
    authLoaded,
    isLoggedIn,
    user,
    lastProjectStorageKey,
    syncCleanSnapshot,
    setMessage,
    applyDefaultProject,
  ])

  const goToLogin = useCallback((message?: string | null) => {
    const redirect =
      typeof window === 'undefined'
        ? '/editor'
        : editorLoginRedirect(window.location.pathname, window.location.search)
    // Ignore React event objects from onClick={goToLogin} wiring.
    const notice = typeof message === 'string' && message.trim()
      ? message.trim()
      : 'Sign in to save your project.'
    openLogin(redirect, notice)
  }, [openLogin])

  // While signed out, stash the editor project before the OAuth redirect so
  // the user lands back on the same work after signing in.
  useEffect(() => {
    if (!authLoaded || isLoggedIn || !studioReady) return
    return setBeforeSignIn(async () => {
      // Untouched editor: nothing worth carrying over.
      if (!isDirty) return
      const project = await buildCurrentProject(projectName.trim() || 'Untitled project')
      if (!project) return
      await saveSignInDraft({
        project,
        path: window.location.pathname,
        sourceTemplateId,
      })
    })
  }, [
    authLoaded,
    isLoggedIn,
    studioReady,
    isDirty,
    setBeforeSignIn,
    buildCurrentProject,
    projectName,
    sourceTemplateId,
  ])

  useEffect(() => {
    if (!authLoaded || !optionsRef.current.visualizerReady) return
    void initializeStudio()
  }, [authLoaded, options.visualizerReady, initializeStudio])

  const isForkedBuiltinTemplate = !currentProjectId && !!sourceTemplateId && !galleryEditTarget
  const isEditingGalleryTemplate = galleryEditTarget !== null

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
    studioReady,
    baselineSettings,
    isLoggedIn,
    authLoaded,
    sourceTemplateId,
    isForkedBuiltinTemplate,
    isEditingGalleryTemplate,
    markDirty,
    noteSettingsChange,
    toggleMenu,
    save,
    saveAsTemplate,
    saveGalleryTemplate,
    exportTemplateJson,
    renameProjectById,
    setDraftProjectName,
    startSaveAs,
    openProject,
    removeProject,
    createNew,
    goToLogin,
  }
}
