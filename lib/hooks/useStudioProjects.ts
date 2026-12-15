'use client'

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { MusicVisualizerProject } from '@/types/project'
import type { VisualizerPreset, VisualizerSettings } from '@/types/visualizer'
import { DEFAULT_PROJECT_NAME, createEmptyProject, isBlankStudioProject } from '@/features/project/defaultProject'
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
} from '@/features/project/projectAccount'
import { buildProjectFile, mergeProjectSettings } from '@/features/project/projectFile'
import { normalizeVisualizerSettings, mergeLayerTransformsForSave } from '@/features/project/projectSettings'
import { resolveSettingsAssets } from '@/features/project/projectAssets'
import { stripLayerSelection } from '@/features/project/settingsSelection'
import type { StoredProjectMeta } from '@/features/project/projectStore'
import {
  buildTemplateDefinition,
  downloadTemplateJson,
  type ExportTemplateCatalogInput,
} from '@/features/templates/templateExport'
import type { ProjectKind, PublishTemplateCatalog } from '@/types/template'
import {
  catalogMetaToPublishCatalog,
  fetchBuiltinCatalog,
  listCatalogTemplates,
  loadBuiltinTemplateForEdit,
  loadCatalogTemplate,
  updateBuiltinTemplate,
  updateCatalogTemplate,
} from '@/features/templates/catalogTemplates'
import { createProjectFromTemplate, getStudioTemplate, resolveDefaultEditorTemplateId } from '@/features/templates/templates'
import { editorLoginRedirect, syncEditorProjectUrl } from '@/utils/editorUrl'
import { saveSignInDraft, takeSignInDraft } from '@/features/project/signInDraftStore'
import {
  duplicateProjectNameMessage,
  findDuplicateProjectName,
  projectSlugIsShared,
  suggestUniqueProjectName,
} from '@/features/project/projectName'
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

function apiError(err: unknown, fallback: string): string {
  const data = err as { data?: { statusMessage?: string }; statusMessage?: string }
  return (
    data.data?.statusMessage ??
    data.statusMessage ??
    (err instanceof Error ? err.message : fallback)
  )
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
  const projectsRef = useRef(projects)
  useEffect(() => {
    projectsRef.current = projects
  }, [projects])
  const saveInFlightRef = useRef(false)

  /**
   * Point the URL at a saved entry: /editor/<name> for projects, ?project=<id> for templates
   * (a template may share its name with a project) and for legacy names another project shares.
   */
  const syncProjectUrl = useCallback((id: string, name: string, kind: ProjectKind = 'project') => {
    const byId = kind === 'template' || projectSlugIsShared(projectsRef.current, id, name, kind)
    const editTemplate =
      kind === 'template' && new URLSearchParams(window.location.search).get('editTemplate') === '1'
    syncEditorProjectUrl({ id, name, byId }, null, null, editTemplate)
  }, [])
  const [busy, setBusy] = useState(false)
  const [message, setMessageState] = useState<string | null>(null)

  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null)
  const [projectName, setProjectName] = useState(DEFAULT_PROJECT_NAME)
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

  /** Switch the editor to a different document (project or template). */
  const setDocument = useCallback(
    (doc: {
      id: string | null
      name: string
      kind: 'project' | 'template'
      sourceTemplateId: string | null
      galleryEditTarget?: GalleryEditTarget | null
    }) => {
      setCurrentProjectId(doc.id)
      loadedProjectIdRef.current = doc.id
      setProjectName(doc.name)
      setSaveAsMode(false)
      setSourceTemplateId(doc.sourceTemplateId)
      setCurrentKind(doc.kind)
      setGalleryEditTarget(doc.galleryEditTarget ?? null)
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

  const requireVisualizer = useCallback((): boolean => {
    if (optionsRef.current.visualizerRef.current) return true
    setMessage('Visualizer is not ready yet — wait a moment and try again.', true)
    return false
  }, [setMessage])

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
  }, [isLoggedIn, setMessage])

  // Fetch the list once on sign-in, so the first time the menu opens it already has projects
  // to show (opening the menu still refreshes it in the background).
  useEffect(() => {
    if (isLoggedIn) void refreshProjects()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per sign-in, not per refresh identity
  }, [isLoggedIn])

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

      const meta = existingId
        ? await updateProjectInAccount(existingId, project, saveOptions)
        : await saveProjectToAccount(project, saveOptions)
      const id = existingId ?? meta.id
      setCurrentProjectId(id)
      loadedProjectIdRef.current = id
      setProjectName(meta.name)
      setCurrentKind(meta.kind ?? 'project')
      rememberProject(id)
      syncProjectUrl(id, meta.name, meta.kind ?? 'project')
      return meta
    },
    [currentProjectId, currentKind, loadKnownProjects, rememberProject, sourceTemplateId, syncProjectUrl],
  )

  const renameProjectById = useCallback(
    async (id: string, name: string) => {
      if (!requireAuth('rename projects')) return

      const trimmed = name.trim() || 'Untitled project'
      const isCurrent = currentProjectId === id
      const previousName = isCurrent ? projectName : null
      const previousProjects = projects

      // Show the new name right away; the server call confirms it (or we roll back below).
      if (isCurrent) setProjectName(trimmed)
      setProjects((list) => list.map((p) => (p.id === id ? { ...p, name: trimmed } : p)))
      const rollback = () => {
        if (previousName !== null) setProjectName(previousName)
        setProjects(previousProjects)
      }

      setBusy(true)
      setMessage(null)
      try {
        const knownProjects = await loadKnownProjects()
        const duplicate = findDuplicateProjectName(knownProjects, trimmed, { excludeId: id })
        if (duplicate) {
          rollback()
          setMessage(duplicateProjectNameMessage(trimmed), true)
          return
        }

        const meta = await renameProjectInAccount(id, trimmed)
        if (isCurrent) {
          setProjectName(meta.name)
          syncProjectUrl(id, meta.name, currentKind)
        }
        if (menuOpen) await refreshProjects()
        setMessage(`Renamed to “${meta.name}”.`)
      } catch (err) {
        rollback()
        setMessage(apiError(err, 'Could not rename project'), true)
      } finally {
        setBusy(false)
      }
    },
    [
      requireAuth,
      currentProjectId,
      currentKind,
      projectName,
      projects,
      loadKnownProjects,
      menuOpen,
      refreshProjects,
      setMessage,
      syncProjectUrl,
    ],
  )

  const save = useCallback(
    /** `nameOverride` saves under that name (state updates from a rename land a render later). */
    async (asNew = false, nameOverride?: string) => {
      if (!requireAuth('save projects')) return
      if (!studioReady) {
        setMessage('Project is still loading — wait a moment and try again.', true)
        return
      }
      if (!requireVisualizer()) return

      const forceNew = asNew || saveAsMode
      // No-op when nothing changed (⌘S / Save should not hit the network).
      if (!isDirty && !forceNew && nameOverride === undefined) return

      let name = (nameOverride ?? projectName).trim() || 'Untitled project'

      // One save at a time: a second call would still see no project id and create a duplicate.
      if (saveInFlightRef.current) return
      saveInFlightRef.current = true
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
        saveInFlightRef.current = false
        setBusy(false)
      }
    },
    [
      requireAuth,
      requireVisualizer,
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
    ],
  )

  /**
   * Rename a project that isn't in the account yet (e.g. a copy of a template).
   * Signed in, applying the name saves the project, so the rename survives a refresh;
   * otherwise it only changes the name locally until the next save.
   */
  const setDraftProjectName = useCallback(
    (name: string) => {
      const trimmed = name.trim() || 'Untitled project'
      // Applying the same name (rename opened, then ✓) changes nothing and must not save.
      if (trimmed === (projectName.trim() || 'Untitled project')) return
      setProjectName(trimmed)
      markDirty()
      if (isLoggedIn && studioReady && currentKind === 'project') {
        void save(false, trimmed)
      }
    },
    [currentKind, isLoggedIn, markDirty, projectName, save, studioReady],
  )

  const saveAsTemplate = useCallback(async () => {
    if (!requireAuth('save templates')) return
    if (!requireVisualizer()) return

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
    requireVisualizer,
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
  ])

  const saveGalleryTemplate = useCallback(async () => {
    if (!requireAuth('save templates')) return
    if (!galleryEditTarget) return
    if (!isDirty) return
    if (!requireVisualizer()) return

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
        setCurrentKind('template')
        applySavedProjectState(stripped)
        syncEditorProjectUrl(null, null, galleryEditTarget.id, true)
        syncCleanSnapshot(stripped.preset, mergeProjectSettings(stripped))
        setMessage(`Updated template “${name}”.`)
      } else {
        const definition = buildTemplateDefinition(
          { id: galleryEditTarget.id, name, ...galleryEditTarget.catalog },
          stripped,
        )
        await updateBuiltinTemplate(galleryEditTarget.id, definition)
        setProjectName(name)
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
    requireVisualizer,
    projectName,
    buildCurrentProject,
    applySavedProjectState,
    syncCleanSnapshot,
    setMessage,
  ])

  const exportTemplateJson = useCallback(
    async (catalog: Omit<ExportTemplateCatalogInput, 'name'>) => {
      const project = await buildCurrentProject(projectName)
      if (!project) return
      const definition = buildTemplateDefinition(
        { ...catalog, name: projectName.trim() || catalog.id },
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
        setDocument({ id, name: project.name, kind: 'project', sourceTemplateId: null })
        syncCleanSnapshot(project.preset, mergeProjectSettings(project))
        rememberProject(id)
        syncProjectUrl(id, project.name)
        setMessage(`Opened “${project.name}”.`)
        closeMenu()
      } catch (err) {
        setMessage(apiError(err, 'Could not open project'), true)
      } finally {
        setBusy(false)
      }
    },
    [
      syncProjectUrl,
      requireAuth,
      isDirty,
      currentProjectId,
      confirm,
      options,
      setDocument,
      syncCleanSnapshot,
      rememberProject,
      closeMenu,
      setMessage,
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
    setDocument({
      id: null,
      name: project.name,
      kind: 'project',
      sourceTemplateId: resolvedTemplateId,
    })
    syncEditorProjectUrl(null, resolvedTemplateId)
    await optionsRef.current.applyLoadedProject(project)
    syncCleanSnapshot(project.preset, mergeProjectSettings(project))
  }, [setDocument, syncCleanSnapshot])

  /** Replace the open document with a blank, unsaved project (no confirmation, menu untouched). */
  const loadBlankProject = useCallback(async () => {
    const key = lastProjectStorageKey()
    if (key) localStorage.removeItem(key)
    const project = createEmptyProject()
    setDocument({ id: null, name: project.name, kind: 'project', sourceTemplateId: null })
    syncEditorProjectUrl(null, null)
    await optionsRef.current.applyLoadedProject(project)
    await optionsRef.current.onNewProject?.()
    syncCleanSnapshot(project.preset, mergeProjectSettings(project))
  }, [setDocument, syncCleanSnapshot, lastProjectStorageKey])

  const createNew = useCallback(async () => {
    if (isDirty) {
      const leave = await confirm('You have unsaved changes. Start a new project anyway?')
      if (!leave) return
    }

    setBusy(true)
    setMessage(null)
    try {
      await loadBlankProject()
      closeMenu()
      setMessage('New project started.')
    } finally {
      setBusy(false)
    }
  }, [isDirty, confirm, loadBlankProject, closeMenu, setMessage])

  const removeProject = useCallback(
    async (id: string, name: string) => {
      if (!requireAuth('delete projects')) return
      const confirmed = await confirm(`Delete “${name}”? This cannot be undone.`, {
        title: 'Delete project',
        confirmLabel: 'Delete',
        destructive: true,
      })
      if (!confirmed) return

      setBusy(true)
      try {
        await deleteProjectFromAccount(id)
        const key = lastProjectStorageKey()
        if (key && localStorage.getItem(key) === id) localStorage.removeItem(key)
        if (currentProjectId === id) {
          // Keep the content open as an unsaved copy, so the user can save it again.
          setCurrentProjectId(null)
          markDirty()
          // Drop the project from the URL: a refresh would try to open the deleted project and discard the copy.
          syncEditorProjectUrl(null, null)
        }
        await refreshProjects()
        setMessage(`Deleted “${name}”.`)
      } catch (err) {
        setMessage(apiError(err, 'Could not delete project'), true)
      } finally {
        setBusy(false)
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
    ],
  )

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
          setDocument({
            id: null,
            name: project.name,
            kind: 'project',
            sourceTemplateId: draft.sourceTemplateId,
          })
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
            setDocument({
              id: pendingCatalogId,
              name: project.name,
              kind: 'template',
              sourceTemplateId: null,
              galleryEditTarget: {
                kind: 'catalog',
                id: pendingCatalogId,
                catalog: catalogMetaToPublishCatalog(template),
              },
            })
            syncEditorProjectUrl(null, null, pendingCatalogId, true)
          } else {
            setDocument({ id: null, name: project.name, kind: 'project', sourceTemplateId: null })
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
          setDocument({
            id: null,
            name: project.name,
            kind: 'template',
            sourceTemplateId: pendingTemplateId,
            galleryEditTarget: {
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
            },
          })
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
          setDocument({
            id: meta.id,
            name: project.name,
            kind: meta.kind === 'template' ? 'template' : 'project',
            sourceTemplateId: meta.sourceTemplateId ?? null,
          })
          syncProjectUrl(meta.id, project.name, meta.kind === 'template' ? 'template' : 'project')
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
              setDocument({ id, name: project.name, kind: 'project', sourceTemplateId: null })
              syncProjectUrl(id, project.name)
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
    syncProjectUrl,
    authLoaded,
    isLoggedIn,
    user,
    lastProjectStorageKey,
    setDocument,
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
