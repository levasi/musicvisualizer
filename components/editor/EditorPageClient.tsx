'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { MusicVisualizerProject } from '@/types/project'
import type { VisualizerSettings } from '@/types/visualizer'
import {
  getDefaultTrack,
  PRIMARY_DEFAULT_TRACK,
} from '@/utils/defaultTracks'
import { getStudioTemplate } from '@/utils/templates'
import { createEmptyProject } from '@/utils/defaultProject'
import { mergeProjectSettings } from '@/utils/projectFile'
import { mergeVisualizerSettingsPatch } from '@/utils/projectSettings'
import { switchAspectRatio } from '@/utils/aspectLayouts'
import { updateLayer } from '@/utils/layers'
import { selectOnlyLayer, toggleLayerInSelection } from '@/utils/layerSelection'
import { isLayerSelectionOnlyChange } from '@/utils/settingsSelection'
import { MusicVisualizer, type MusicVisualizerHandle } from '@/components/visualizer/MusicVisualizer'
import { LayersPanel } from '@/components/visualizer/LayersPanel'
import { EditorHeader } from '@/components/editor/EditorHeader'
import { EditorSidebar, type EditorSidebarTab } from '@/components/editor/EditorSidebar'
import { EditorExportDialog } from '@/components/editor/EditorExportDialog'
import { EditorAudioPanel } from '@/components/editor/EditorAudioPanel'
import { EditorCanvasTools, EditorCanvasRightTools } from '@/components/editor/EditorCanvasTools'
import { EditorPlaybackChrome } from '@/components/editor/EditorPlaybackChrome'
import { EditorProjectLoader } from '@/components/editor/EditorProjectLoader'
import { ExportTemplateDialog } from '@/components/editor/ExportTemplateDialog'
import { EditorTour } from '@/components/editor/tour/EditorTour'
import { ExportProgressDialog } from '@/components/editor/ExportProgressDialog'
import { useVisualizerSettings, type VisualizerSettingsPatch } from '@/lib/hooks/useVisualizerSettings'
import { useStudioProjects } from '@/lib/hooks/useStudioProjects'
import { useSettingsHistory } from '@/lib/hooks/useSettingsHistory'
import { useMobileDetection } from '@/lib/hooks/useMobileDetection'
import { useSpectrumPanelVisible } from '@/lib/hooks/useSpectrumPanelVisible'
import { useThirdsGridVisible } from '@/lib/hooks/useThirdsGridVisible'
import { useLayerSnapEnabled } from '@/lib/hooks/useLayerSnapEnabled'
import { useEditorTourSeen } from '@/lib/hooks/useEditorTourSeen'
import { useAuth } from '@/lib/providers/auth-provider'

function isEditableKeyboardTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return true
  if (target instanceof HTMLSelectElement) return true
  if (target.isContentEditable) return true
  return !!target.closest('[contenteditable="true"], [role="dialog"], [data-confirm-dialog]')
}

function isModKey(event: KeyboardEvent) {
  return event.metaKey || event.ctrlKey
}

export interface EditorPageClientProps {
  templateId: string | null
  projectId: string | null
  catalogId: string | null
  editTemplate: boolean
}

function MobileEditorNotice() {
  return (
    <div className="studio-editor studio-shell editor-mobile-notice">
      <div className="editor-mobile-notice__inner">
        <div className="editor-mobile-notice__stack">
          <div className="editor-mobile-notice__icon">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="32"
              height="32"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect width="18" height="18" x="3" y="3" rx="2" />
              <path d="M3 9h18" />
            </svg>
          </div>
          <h1 className="editor-mobile-notice__title">Desktop Only</h1>
          <p className="editor-mobile-notice__text">
            The editor is only available on desktop devices. Please visit this page on a desktop computer to access the full editing experience.
          </p>
        </div>
      </div>
    </div>
  )
}

export function EditorPageClient({
  templateId,
  projectId,
  catalogId,
  editTemplate,
}: EditorPageClientProps) {
  const { isMobile, isHydrated } = useMobileDetection()

  // Wait for hydration before mounting the desktop editor so mobile never
  // briefly loads MusicVisualizer (and its fullscreen cleanup) then tears it down.
  if (!isHydrated) {
    return <EditorProjectLoader />
  }

  if (isMobile) {
    return <MobileEditorNotice />
  }

  return (
    <DesktopEditor
      templateId={templateId}
      projectId={projectId}
      catalogId={catalogId}
      editTemplate={editTemplate}
    />
  )
}

function DesktopEditor({
  templateId,
  projectId,
  catalogId,
  editTemplate,
}: EditorPageClientProps) {
  const activeTemplateId = projectId || catalogId ? null : templateId
  const [exportDialogOpen, setExportDialogOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const { isAdmin } = useAuth()

  const starterProject = useMemo(() => createEmptyProject(), [])
  const starterSettings = useMemo(() => mergeProjectSettings(starterProject), [starterProject])

  const visualizerRef = useRef<MusicVisualizerHandle | null>(null)

  const { settings, preset, setPreset, loadSettings } =
    useVisualizerSettings(starterSettings)

  const settingsRef = useRef(settings)

  useEffect(() => {
    settingsRef.current = settings
  }, [settings])

  const getSettings = useCallback(() => settingsRef.current, [])

  const loadSettingsWithRef = useCallback(
    (next: VisualizerSettings) => {
      settingsRef.current = next
      loadSettings(next)
    },
    [loadSettings],
  )

  useEffect(() => {
    setPreset(starterProject.preset)
  }, [setPreset, starterProject.preset])

  const [hasAudio, setHasAudio] = useState(false)
  const [isDefaultAudio, setIsDefaultAudio] = useState(false)
  const [activeDefaultTrackId, setActiveDefaultTrackId] = useState<string | null>(null)
  const [sidebarTab, setSidebarTab] = useState<EditorSidebarTab>('layers')
  const [visualizerReady, setVisualizerReady] = useState(false)
  const [audioFileName, setAudioFileName] = useState('')
  const { visible: spectrumVisible, toggle: toggleSpectrumVisible } = useSpectrumPanelVisible()
  const { visible: thirdsGridVisible, toggle: toggleThirdsGridVisible } = useThirdsGridVisible()
  const { enabled: layerSnapEnabled, toggle: toggleLayerSnapEnabled } = useLayerSnapEnabled()
  const {
    recordBeforeChange,
    undo: undoSettings,
    redo: redoSettings,
    clear: clearSettingsHistory,
  } = useSettingsHistory()

  const readFrequencyFrame = useCallback(() => {
    return visualizerRef.current?.getFrequencyFrame() ?? null
  }, [])

  const applyDefaultTrack = useCallback(
    async (trackId: string = PRIMARY_DEFAULT_TRACK.id, options?: { defer?: boolean }) => {
      const track = getDefaultTrack(trackId) ?? PRIMARY_DEFAULT_TRACK
      setHasAudio(true)
      setIsDefaultAudio(true)
      setActiveDefaultTrackId(track.id)
      setAudioFileName(track.name)

      const load = () => visualizerRef.current?.loadAudio(track.url)
      if (!options?.defer) {
        await load()
        return
      }

      // Let the editor shell and canvas paint before pulling the large demo MP3.
      await new Promise<void>((resolve) => {
        const run = () => {
          void Promise.resolve(load()).finally(resolve)
        }
        const idle = (
          globalThis as typeof globalThis & {
            requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
          }
        ).requestIdleCallback
        if (typeof idle === 'function') {
          idle(() => run(), { timeout: 1800 })
        } else {
          globalThis.setTimeout(run, 250)
        }
      })
    },
    [],
  )

  const applyLoadedProject = useCallback(
    async (project: MusicVisualizerProject) => {
      const next = mergeProjectSettings(project)
      loadSettingsWithRef(next)
      setPreset(project.preset)
      visualizerRef.current?.setPreset(project.preset)
      visualizerRef.current?.loadSettings(next)
      await visualizerRef.current?.applyProject(project)
      if (project.audio) {
        setHasAudio(true)
        setIsDefaultAudio(false)
        setActiveDefaultTrackId(null)
        setAudioFileName(project.audio.name)
      } else {
        await applyDefaultTrack(PRIMARY_DEFAULT_TRACK.id, { defer: true })
      }
      clearSettingsHistory()
    },
    [applyDefaultTrack, clearSettingsHistory, loadSettingsWithRef, setPreset],
  )

  const {
    menuOpen,
    setMenuOpen,
    projects,
    projectsLoading,
    busy: projectBusy,
    message: projectMessage,
    currentProjectId,
    projectName,
    isDirty,
    saveAsMode,
    studioReady,
    baselineSettings,
    isLoggedIn,
    authLoaded,
    saveAsTemplate,
    saveGalleryTemplate,
    exportTemplateJson,
    sourceTemplateId,
    isForkedBuiltinTemplate,
    isEditingGalleryTemplate,
    markDirty,
    noteSettingsChange,
    toggleMenu,
    save: saveProject,
    renameProjectById,
    setDraftProjectName,
    startSaveAs,
    openProject,
    removeProject,
    createNew,
    goToLogin,
  } = useStudioProjects({
    visualizerRef,
    visualizerReady,
    settings,
    getSettings,
    preset,
    loadSettings: loadSettingsWithRef,
    setPreset,
    applyLoadedProject,
    initialTemplateId: activeTemplateId,
    initialProjectId: projectId,
    initialCatalogId: catalogId,
    initialEditTemplate: editTemplate && isAdmin,
  })

  const { seen: hasSeenTour, markSeen: markTourSeen } = useEditorTourSeen()
  const [tourOpen, setTourOpen] = useState(false)
  const [tourSession, setTourSession] = useState(0)
  const autoStartedTourRef = useRef(false)

  useEffect(() => {
    if (!studioReady || hasSeenTour || autoStartedTourRef.current) return
    const timeoutId = window.setTimeout(() => {
      autoStartedTourRef.current = true
      setTourOpen(true)
    }, 400)
    return () => window.clearTimeout(timeoutId)
  }, [studioReady, hasSeenTour])

  const startTour = useCallback(() => {
    autoStartedTourRef.current = true
    setTourSession((n) => n + 1)
    setTourOpen(true)
  }, [])

  const finishTour = useCallback(() => {
    setTourOpen(false)
    markTourSeen()
    setSidebarTab('layers')
  }, [markTourSeen])

  const onFileSelect = useCallback(async (file: File) => {
    setHasAudio(true)
    setIsDefaultAudio(false)
    setActiveDefaultTrackId(null)
    setAudioFileName(file.name)
    markDirty()
    await visualizerRef.current?.loadFile(file)
  }, [markDirty])

  const onDefaultTrackSelect = useCallback(
    async (trackId: string) => {
      if (trackId === activeDefaultTrackId) return
      await applyDefaultTrack(trackId)
    },
    [activeDefaultTrackId, applyDefaultTrack],
  )

  const onAudioRemove = useCallback(() => {
    void applyDefaultTrack()
    markDirty()
  }, [applyDefaultTrack, markDirty])

  const onSettingsPatch = useCallback(
    (partial: VisualizerSettingsPatch) => {
      const current = settingsRef.current
      const next = mergeVisualizerSettingsPatch(
        current,
        typeof partial === 'function' ? partial(current) : partial,
      )
      const selectionOnly = isLayerSelectionOnlyChange(current, next)
      if (!selectionOnly) {
        recordBeforeChange(current)
      }
      loadSettingsWithRef(next)
      if (!selectionOnly) {
        noteSettingsChange(next)
      }
    },
    [loadSettingsWithRef, noteSettingsChange, recordBeforeChange],
  )

  const restoreSettings = useCallback(
    (next: VisualizerSettings) => {
      loadSettingsWithRef(next)
      noteSettingsChange(next)
      visualizerRef.current?.loadSettings(next)
    },
    [loadSettingsWithRef, noteSettingsChange],
  )

  const handleUndo = useCallback(() => {
    const previous = undoSettings(settingsRef.current)
    if (!previous) return
    restoreSettings(previous)
  }, [restoreSettings, undoSettings])

  const handleRedo = useCallback(() => {
    const next = redoSettings(settingsRef.current)
    if (!next) return
    restoreSettings(next)
  }, [redoSettings, restoreSettings])

  const handleSaveShortcut = useCallback(() => {
    if (!studioReady || projectBusy || !isDirty) return
    if (!isLoggedIn) {
      goToLogin()
      return
    }
    if (isEditingGalleryTemplate) {
      void saveGalleryTemplate()
      return
    }
    void saveProject()
  }, [
    goToLogin,
    isDirty,
    isEditingGalleryTemplate,
    isLoggedIn,
    projectBusy,
    saveGalleryTemplate,
    saveProject,
    studioReady,
  ])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isModKey(event)) return
      if (isEditableKeyboardTarget(event.target)) return

      const key = event.key.toLowerCase()

      if (key === 's') {
        event.preventDefault()
        handleSaveShortcut()
        return
      }

      if (key === 'z' && !event.shiftKey && !event.altKey) {
        event.preventDefault()
        handleUndo()
        return
      }

      if ((key === 'z' && event.shiftKey) || key === 'y') {
        event.preventDefault()
        handleRedo()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleRedo, handleSaveShortcut, handleUndo])

  const onLayerImage = useCallback(({ layerId, url }: { layerId: string; url: string }) => {
    markDirty()
    visualizerRef.current?.loadImage(url, layerId)
  }, [markDirty])

  const onFrequencyBandsChange = useCallback(
    (bands: VisualizerSettings['frequencyBands']) => onSettingsPatch({ frequencyBands: bands }),
    [onSettingsPatch],
  )

  const onSpectrumBandHalfWidthLogChange = useCallback(
    (value: number) => onSettingsPatch({ spectrumBandHalfWidthLog: value }),
    [onSettingsPatch],
  )

  const statusMessage = projectMessage
  const statusTone =
    projectMessage?.startsWith('Could') || projectMessage?.startsWith('Sign in')
      ? 'error'
      : projectMessage?.includes('not embedded') || projectMessage?.includes('Audio was')
        ? 'warn'
        : 'default'

  const forkTemplateName = sourceTemplateId ? getStudioTemplate(sourceTemplateId).name : null

  return (
    <div className="studio-editor studio-shell">
      <EditorHeader
          projectBusy={projectBusy}
          studioReady={studioReady}
          isDirty={isDirty}
          isLoggedIn={isLoggedIn}
          isAdmin={isAdmin}
          authLoaded={authLoaded}
          currentProjectId={currentProjectId}
          menuOpen={menuOpen}
          projectName={projectName}
          projects={projects}
          projectsLoading={projectsLoading}
          saveAsMode={saveAsMode}
          statusMessage={statusMessage}
          statusTone={statusTone}
          isForkedBuiltinTemplate={isForkedBuiltinTemplate}
          forkTemplateName={forkTemplateName}
          isEditingGalleryTemplate={isEditingGalleryTemplate}
          onCreateNew={() => void createNew()}
          onSave={() => {
            handleSaveShortcut()
          }}
          onToggleMenu={() => void toggleMenu()}
          onOpenChange={setMenuOpen}
          onRenameProject={(event) => renameProjectById(event.id, event.name)}
          onSetDraftName={setDraftProjectName}
          onSaveAs={startSaveAs}
          onSaveAsTemplate={isAdmin ? () => void saveAsTemplate() : undefined}
          onExportTemplateJson={isAdmin ? () => setExportDialogOpen(true) : undefined}
          onOpenProject={(id) => void openProject(id)}
          onDelete={(event) => void removeProject(event.id, event.name)}
          onLogin={goToLogin}
          onStartTour={startTour}
          onExport={() => setExportOpen(true)}
        />

        <EditorExportDialog
          open={exportOpen}
          onOpenChange={setExportOpen}
        visualizerRef={visualizerRef}
        projectAspectRatio={settings.aspectRatio}
      />

      <ExportTemplateDialog
        open={exportDialogOpen}
        busy={projectBusy}
        defaultId={projectName.trim().toLowerCase().replace(/\s+/g, '-')}
        defaultName={projectName}
        onOpenChange={setExportDialogOpen}
        onExport={async (catalog) => {
          await exportTemplateJson(catalog)
          setExportDialogOpen(false)
        }}
      />

      <div className="studio-editor__body">
        {!studioReady ? <EditorProjectLoader /> : null}
        <main className="studio-editor__main">
          <EditorSidebar
            tab={sidebarTab}
            onTabChange={setSidebarTab}
            audioPanel={
              <EditorAudioPanel
                hasAudio={hasAudio}
                isDefaultAudio={isDefaultAudio}
                activeDefaultTrackId={activeDefaultTrackId}
                audioFileName={audioFileName}
                projectBpm={settings.projectBpm}
                onAudioSelect={(file) => void onFileSelect(file)}
                onAudioRemove={onAudioRemove}
                onDefaultTrackSelect={(trackId) => void onDefaultTrackSelect(trackId)}
                onProjectBpmChange={(value) => onSettingsPatch({ projectBpm: value })}
              />
            }
          >
            <LayersPanel
              settings={settings}
              variant="studio"
              className="min-h-0"
              baselineLayers={baselineSettings?.layers}
              onUpdateSettings={onSettingsPatch}
              onLayerImage={onLayerImage}
            />
          </EditorSidebar>

          <section className="studio-editor__workspace">
            <div data-tour="canvas" className="studio-canvas-frame">
              <div className="studio-canvas-frame__row">
                <EditorCanvasTools
                  value={settings.aspectRatio}
                  aspectLayouts={settings.aspectLayouts}
                  onChange={(aspectRatio) =>
                    onSettingsPatch((prev) => switchAspectRatio(prev, aspectRatio))
                  }
                  visualizerRef={visualizerRef}
                  onToggleFullscreen={() => void visualizerRef.current?.toggleFullscreen()}
                  onResetCanvasView={() => visualizerRef.current?.resetCanvasView()}
                />
                <div className="studio-canvas-frame__stage">
                  <MusicVisualizer
                    ref={visualizerRef}
                    audioUrl={null}
                    preset={preset}
                    settings={settings}
                    showControls={false}
                    className="h-full min-h-0"
                    showThirdsGrid={thirdsGridVisible}
                    layerSnapEnabled={layerSnapEnabled}
                    onReady={() => setVisualizerReady(true)}
                    onLayerSelect={(layerId, options) => {
                      onSettingsPatch((prev) => {
                        if (layerId == null) return selectOnlyLayer(null)
                        if (options?.additive) return toggleLayerInSelection(prev, layerId)
                        return selectOnlyLayer(layerId)
                      })
                    }}
                    onLayerTransform={(layerId, patch) => {
                      onSettingsPatch((prev) => ({
                        layers: updateLayer(prev.layers ?? [], layerId, patch),
                      }))
                    }}
                  />
                </div>
                <EditorCanvasRightTools
                  spectrumVisible={spectrumVisible}
                  onToggleSpectrum={toggleSpectrumVisible}
                  thirdsGridVisible={thirdsGridVisible}
                  onToggleThirdsGrid={toggleThirdsGridVisible}
                  layerSnapEnabled={layerSnapEnabled}
                  onToggleLayerSnap={toggleLayerSnapEnabled}
                />
              </div>
            </div>

            <EditorPlaybackChrome
              visualizerRef={visualizerRef}
              hasAudio={hasAudio}
              isDefaultAudio={isDefaultAudio}
              onOpenAudioTab={() => setSidebarTab('audio')}
              getFrame={readFrequencyFrame}
              frequencyBands={settings.frequencyBands}
              onFrequencyBandsChange={onFrequencyBandsChange}
              spectrumBandHalfWidthLog={settings.spectrumBandHalfWidthLog}
              onSpectrumBandHalfWidthLogChange={onSpectrumBandHalfWidthLogChange}
              spectrumVisible={spectrumVisible}
            />
          </section>
        </main>
      </div>

      <EditorTour
        key={tourSession}
        open={tourOpen}
        sidebarTab={sidebarTab}
        onSidebarTabChange={setSidebarTab}
        onFinish={finishTour}
      />
      <ExportProgressDialog visualizerRef={visualizerRef} />
    </div>
  )
}
