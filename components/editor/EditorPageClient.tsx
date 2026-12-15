'use client'

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import type { MusicVisualizerProject } from '@/types/project'
import type { VisualizerSettings } from '@/types/visualizer'
import {
  getDefaultTrack,
  PRIMARY_DEFAULT_TRACK,
} from '@/features/audio/defaultTracks'
import { getStudioTemplate } from '@/features/templates/templates'
import { createEmptyProject } from '@/features/project/defaultProject'
import { mergeProjectSettings } from '@/features/project/projectFile'
import { mergeVisualizerSettingsPatch } from '@/features/project/projectSettings'
import { switchAspectRatio } from '@/utils/aspectLayouts'
import { aspectRatioToCss, aspectRatioToParts } from '@/utils/aspectRatio'
import { updateLayer } from '@/layers/shared/layers'
import { selectOnlyLayer, toggleLayerInSelection } from '@/layers/shared/layerSelection'
import { isLayerSelectionOnlyChange } from '@/features/project/settingsSelection'
import { MusicVisualizer, type MusicVisualizerHandle } from '@/components/visualizer/MusicVisualizer'
import { LayersPanel } from '@/components/visualizer/LayersPanel/LayersPanel'
import { EditorHeader } from '@/components/editor/EditorHeader'
import { EditorSidebar, type EditorSidebarTab } from '@/components/editor/EditorSidebar'
import { EditorNavigationContext } from '@/layers/shared/fields/editorNavigationContext'
import { EditorBandsPanel } from '@/components/editor/EditorBandsPanel/EditorBandsPanel'
import { EditorExportDialog } from '@/components/editor/EditorExportDialog/EditorExportDialog'
import { EditorAudioPanel } from '@/components/editor/EditorAudioPanel'
import { EditorCanvasToolsCluster } from '@/components/editor/EditorCanvasToolsCluster'
import { EditorRail } from '@/components/editor/EditorRail/EditorRail'
import { EditorPlaybackChrome } from '@/components/editor/EditorPlaybackChrome'
import { EditorProjectLoader } from '@/components/editor/EditorProjectLoader'
import { ExportTemplateDialog } from '@/components/editor/ExportTemplateDialog'
import { EditorTour } from '@/components/editor/tour/EditorTour/EditorTour'
import { ExportProgressDialog } from '@/components/editor/ExportProgressDialog/ExportProgressDialog'
import { useVisualizerSettings, type VisualizerSettingsPatch } from '@/lib/hooks/useVisualizerSettings'
import { useStudioProjects } from '@/lib/hooks/useStudioProjects'
import { useSettingsHistory } from '@/lib/hooks/useSettingsHistory'
import { useSpectrumPanelVisible } from '@/lib/hooks/useSpectrumPanelVisible'
import { useSidebarPanelOpen } from '@/lib/hooks/useSidebarPanelOpen'
import { useThirdsGridVisible } from '@/lib/hooks/useThirdsGridVisible'
import { useLayerSnapEnabled } from '@/lib/hooks/useLayerSnapEnabled'
import { EDITOR_TOUR_SEEN_KEY, useEditorTourSeen } from '@/lib/hooks/useEditorTourSeen'
import { useEditorKeyboardShortcuts } from '@/lib/hooks/useEditorKeyboardShortcuts'
import { useAuth } from '@/lib/providers/auth-provider'
import { detectBpm } from '@/features/audio/detectBpm'

export interface EditorPageClientProps {
  templateId: string | null
  projectId: string | null
  catalogId: string | null
  editTemplate: boolean
}

export function EditorPageClient({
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
  const [selectedBandId, setSelectedBandId] = useState<string | null>(null)
  const [visualizerReady, setVisualizerReady] = useState(false)
  const [audioFileName, setAudioFileName] = useState('')
  const {
    visible: spectrumVisible,
    setVisible: setSpectrumVisible,
    toggle: toggleSpectrumVisible,
  } = useSpectrumPanelVisible()
  const { open: sidebarPanelOpen, setOpen: setSidebarPanelOpen } = useSidebarPanelOpen()
  const { visible: thirdsGridVisible, toggle: toggleThirdsGridVisible } = useThirdsGridVisible()
  const { enabled: layerSnapEnabled, toggle: toggleLayerSnapEnabled } = useLayerSnapEnabled()

  const openSidebarTab = useCallback((tab: EditorSidebarTab) => {
    setSidebarTab(tab)
    setSidebarPanelOpen(true)
  }, [setSidebarPanelOpen])

  const editorNavigation = useMemo(
    () => ({
      openAudioTab: () => openSidebarTab('audio'),
      openBandsTab: () => {
        openSidebarTab('bands')
        // Bands are added on the spectrum graph, so make sure it is showing.
        setSpectrumVisible(true)
      },
    }),
    [openSidebarTab, setSpectrumVisible],
  )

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

  // Tempo of an uploaded song, detected by Essentia in the background (the audio panel is locked
  // meanwhile). Loading a project, switching tracks, or a newer upload bumps the token, so a late
  // result is dropped instead of landing in the wrong song or project.
  const [bpmDetecting, setBpmDetecting] = useState(false)
  const [bpmError, setBpmError] = useState<string | null>(null)
  const bpmDetectTokenRef = useRef(0)
  const cancelBpmDetection = useCallback(() => {
    bpmDetectTokenRef.current += 1
    setBpmDetecting(false)
    setBpmError(null)
  }, [])

  const applyLoadedProject = useCallback(
    async (project: MusicVisualizerProject) => {
      cancelBpmDetection()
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
    [applyDefaultTrack, cancelBpmDetection, clearSettingsHistory, loadSettingsWithRef, setPreset],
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

  const { markSeen: markTourSeen } = useEditorTourSeen()
  const [tourOpen, setTourOpen] = useState(false)
  const [tourSession, setTourSession] = useState(0)
  const autoStartedTourRef = useRef(false)

  // Open on mount, not after the project loads: the first step is a centered welcome card that
  // needs no layout, and it is the largest text a first-time visitor sees (the page's LCP).
  // Storage is read directly so returning visitors never get a flash of the tour.
  useEffect(() => {
    if (autoStartedTourRef.current) return
    try {
      if (window.localStorage.getItem(EDITOR_TOUR_SEEN_KEY) === '1') return
    } catch {
      // storage unavailable: treat as a first visit
    }
    autoStartedTourRef.current = true
    setTourOpen(true)
  }, [])

  const startTour = useCallback(() => {
    autoStartedTourRef.current = true
    setTourSession((n) => n + 1)
    setTourOpen(true)
  }, [])

  const finishTour = useCallback(() => {
    setTourOpen(false)
    markTourSeen()
    openSidebarTab('layers')
  }, [markTourSeen, openSidebarTab])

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

  const detectUploadBpm = useCallback(
    (file: File) => {
      const token = ++bpmDetectTokenRef.current
      setBpmDetecting(true)
      setBpmError(null)
      void detectBpm(file)
        .catch(() => ({ error: 'BPM detection failed. Enter the BPM manually.' }))
        .then((result) => {
          if (token !== bpmDetectTokenRef.current) return
          if ('bpm' in result) onSettingsPatch({ projectBpm: result.bpm })
          else setBpmError(result.error)
          setBpmDetecting(false)
        })
    },
    [onSettingsPatch],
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

  const handleResetView = useCallback(() => visualizerRef.current?.resetCanvasView(), [])

  useEditorKeyboardShortcuts({
    onSave: handleSaveShortcut,
    onUndo: handleUndo,
    onRedo: handleRedo,
    onResetView: handleResetView,
  })

  const onLayerImage = useCallback(({ layerId, url }: { layerId: string; url: string }) => {
    markDirty()
    visualizerRef.current?.loadImage(url, layerId)
  }, [markDirty])

  const onFrequencyBandsChange = useCallback(
    (bands: VisualizerSettings['frequencyBands']) => onSettingsPatch({ frequencyBands: bands }),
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

  const canvasToolsProps = {
    aspectRatio: settings.aspectRatio,
    aspectLayouts: settings.aspectLayouts,
    onAspectRatioChange: (aspectRatio: typeof settings.aspectRatio) =>
      onSettingsPatch((prev) => switchAspectRatio(prev, aspectRatio)),
    visualizerRef,
    spectrumVisible,
    onToggleSpectrum: toggleSpectrumVisible,
    thirdsGridVisible,
    onToggleThirdsGrid: toggleThirdsGridVisible,
    layerSnapEnabled,
    onToggleLayerSnap: toggleLayerSnapEnabled,
  }

  const previewAspectParts = aspectRatioToParts(settings.aspectRatio)
  const previewAspectStyle = {
    '--preview-aspect': aspectRatioToCss(settings.aspectRatio),
    '--preview-aspect-w': String(previewAspectParts.w),
    '--preview-aspect-h': String(previewAspectParts.h),
  } as CSSProperties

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

      <div className="studio-editor-body">
        {!studioReady ? <EditorProjectLoader /> : null}
        <main className="studio-editor-main">
          <EditorNavigationContext.Provider value={editorNavigation}>
          <EditorSidebar
            tab={sidebarTab}
            onTabChange={setSidebarTab}
            panelOpen={sidebarPanelOpen}
            onPanelOpenChange={setSidebarPanelOpen}
            canvasTools={<EditorCanvasToolsCluster {...canvasToolsProps} />}
            audioPanel={
              <EditorAudioPanel
                hasAudio={hasAudio}
                isDefaultAudio={isDefaultAudio}
                activeDefaultTrackId={activeDefaultTrackId}
                audioFileName={audioFileName}
                projectBpm={settings.projectBpm}
                bpmDetecting={bpmDetecting}
                bpmError={bpmError}
                onAudioSelect={(file) => {
                  void onFileSelect(file)
                  detectUploadBpm(file)
                }}
                onAudioRemove={() => {
                  cancelBpmDetection()
                  onAudioRemove()
                }}
                onDefaultTrackSelect={(trackId) => {
                  cancelBpmDetection()
                  void onDefaultTrackSelect(trackId)
                }}
                onProjectBpmChange={(value) => {
                  cancelBpmDetection()
                  onSettingsPatch({ projectBpm: value })
                }}
              />
            }
            bandsPanel={
              <EditorBandsPanel
                bands={settings.frequencyBands}
                layers={settings.layers}
                selectedBandId={selectedBandId}
                onSelectedBandIdChange={setSelectedBandId}
                onBandsChange={onFrequencyBandsChange}
              />
            }
          >
            <LayersPanel
              settings={settings}
              variant="studio"
              baselineLayers={baselineSettings?.layers}
              onUpdateSettings={onSettingsPatch}
              onLayerImage={onLayerImage}
            />
          </EditorSidebar>
          </EditorNavigationContext.Provider>

          <section className="studio-editor-workspace">
            <div
              data-tour="canvas"
              className="studio-canvas-frame"
              style={previewAspectStyle}
            >
              <div className="studio-canvas-frame-row">
                <div className="studio-canvas-frame-stage">
                  <MusicVisualizer
                    ref={visualizerRef}
                    audioUrl={null}
                    preset={preset}
                    settings={settings}
                    showControls={false}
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
              </div>
            </div>

            <EditorPlaybackChrome
              visualizerRef={visualizerRef}
              hasAudio={hasAudio}
              isDefaultAudio={isDefaultAudio}
              onOpenAudioTab={() => openSidebarTab('audio')}
              getFrame={readFrequencyFrame}
              frequencyBands={settings.frequencyBands}
              onFrequencyBandsChange={onFrequencyBandsChange}
              selectedBandId={selectedBandId}
              onSelectedBandIdChange={setSelectedBandId}
              onBandOpen={() => openSidebarTab('bands')}
              spectrumVisible={spectrumVisible}
            />
          </section>

          <EditorRail
            as="aside"
            side="end"
            desktopOnly
            className="editor-canvas-settings-rail"
            aria-label="Canvas settings"
          >
            <EditorCanvasToolsCluster {...canvasToolsProps} />
          </EditorRail>
        </main>
      </div>

      <EditorTour
        key={tourSession}
        open={tourOpen}
        sidebarTab={sidebarTab}
        sidebarPanelOpen={sidebarPanelOpen}
        onSidebarTabChange={openSidebarTab}
        onFinish={finishTour}
      />
      <ExportProgressDialog visualizerRef={visualizerRef} />
    </div>
  )
}
