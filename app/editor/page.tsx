'use client'

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import type { MusicVisualizerProject } from '@/types/project'
import type { VisualizerSettings } from '@/types/visualizer'
import {
  DEFAULT_TRACK_URL,
  getDefaultTrack,
  PRIMARY_DEFAULT_TRACK,
} from '@/utils/defaultTracks'
import { getStudioTemplate } from '@/utils/templates'
import { createEmptyProject } from '@/utils/defaultProject'
import { mergeProjectSettings } from '@/utils/projectFile'
import { mergeVisualizerSettingsPatch } from '@/utils/projectSettings'
import { updateLayer } from '@/utils/layers'
import { MusicVisualizer, type MusicVisualizerHandle } from '@/components/visualizer/MusicVisualizer'
import { LayersPanel } from '@/components/visualizer/LayersPanel'
import { EditorHeader } from '@/components/editor/EditorHeader'
import { EditorSidebar, type EditorSidebarTab } from '@/components/editor/EditorSidebar'
import { EditorExportPanel } from '@/components/editor/EditorExportPanel'
import { EditorAudioPanel } from '@/components/editor/EditorAudioPanel'
import { EditorCanvasTools, EditorCanvasRightTools } from '@/components/editor/EditorCanvasTools'
import { EditorPlaybackChrome } from '@/components/editor/EditorPlaybackChrome'
import { EditorProjectLoader } from '@/components/editor/EditorProjectLoader'
import { ExportTemplateDialog } from '@/components/editor/ExportTemplateDialog'
import { EditorTour } from '@/components/editor/tour/EditorTour'
import { useVisualizerSettings, type VisualizerSettingsPatch } from '@/lib/hooks/useVisualizerSettings'
import { useStudioProjects } from '@/lib/hooks/useStudioProjects'
import { useMobileDetection } from '@/lib/hooks/useMobileDetection'
import { useSpectrumPanelVisible } from '@/lib/hooks/useSpectrumPanelVisible'
import { useThirdsGridVisible } from '@/lib/hooks/useThirdsGridVisible'
import { useLayerSnapEnabled } from '@/lib/hooks/useLayerSnapEnabled'
import { useEditorTourSeen } from '@/lib/hooks/useEditorTourSeen'
import { useAuth } from '@/lib/providers/auth-provider'
import { cn } from '@/lib/utils'

function MobileEditorNotice() {
  return (
    <div className="studio-editor studio-shell h-dvh max-h-dvh flex items-center justify-center text-foreground p-6">
      <div className="max-w-md text-center space-y-4">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-muted mb-2">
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
            className="text-muted-foreground"
          >
            <rect width="18" height="18" x="3" y="3" rx="2" />
            <path d="M3 9h18" />
          </svg>
        </div>
        <h1 className="text-2xl font-semibold">Desktop Only</h1>
        <p className="text-muted-foreground">
          The editor is only available on desktop devices. Please visit this page on a desktop computer to access the full editing experience.
        </p>
      </div>
    </div>
  )
}

function EditorPageContent() {
  const { isMobile, isHydrated } = useMobileDetection()

  // Show loading during hydration to prevent SSR mismatch
  if (!isHydrated) {
    return (
      <div className="studio-editor studio-shell h-dvh max-h-dvh flex items-center justify-center text-foreground">
        <div className="text-sm text-muted-foreground">Loading editor…</div>
      </div>
    )
  }

  // Early return for mobile - prevents initializing editor hooks
  if (isMobile) {
    return <MobileEditorNotice />
  }

  return <DesktopEditor />
}

function DesktopEditor() {
  const searchParams = useSearchParams()
  const templateId = searchParams.get('template')
  const projectId = searchParams.get('project')
  const catalogId = searchParams.get('catalog')
  const editTemplate = searchParams.get('editTemplate') === '1'
  const activeTemplateId = projectId || catalogId ? null : templateId
  const [exportDialogOpen, setExportDialogOpen] = useState(false)
  const { isAdmin } = useAuth()

  const starterProject = useMemo(() => createEmptyProject(), [])
  const starterSettings = useMemo(() => mergeProjectSettings(starterProject), [starterProject])

  const visualizerRef = useRef<MusicVisualizerHandle | null>(null)

  const { settings, preset, setPreset, loadSettings } =
    useVisualizerSettings(starterSettings)

  const settingsRef = useRef(settings)

  useEffect(() => {
    document.title = 'Editor — Music Visualizer'
  }, [])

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

  const readFrequencyFrame = useCallback(() => {
    return visualizerRef.current?.getFrequencyFrame() ?? null
  }, [])

  const applyDefaultTrack = useCallback(
    async (trackId: string = PRIMARY_DEFAULT_TRACK.id) => {
      const track = getDefaultTrack(trackId) ?? PRIMARY_DEFAULT_TRACK
      await visualizerRef.current?.loadAudio(track.url)
      setHasAudio(true)
      setIsDefaultAudio(true)
      setActiveDefaultTrackId(track.id)
      setAudioFileName(track.name)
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
        await applyDefaultTrack()
      }
    },
    [applyDefaultTrack, loadSettingsWithRef, setPreset],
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
    onNewProject: () => {
      void applyDefaultTrack()
    },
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
      const next = mergeVisualizerSettingsPatch(
        settingsRef.current,
        typeof partial === 'function' ? partial(settingsRef.current) : partial,
      )
      loadSettingsWithRef(next)
      noteSettingsChange(next)
    },
    [loadSettingsWithRef, noteSettingsChange],
  )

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
  const statusClass = cn(
    projectMessage?.startsWith('Could') ||
      projectMessage?.startsWith('Sign in')
      ? 'text-rose-400'
      : projectMessage?.includes('not embedded') || projectMessage?.includes('Audio was')
        ? 'text-amber-400'
        : 'text-muted-foreground',
  )

  const forkTemplateName = sourceTemplateId ? getStudioTemplate(sourceTemplateId).name : null

  return (
    <div className="studio-editor studio-shell relative h-dvh max-h-dvh flex flex-col overflow-hidden text-foreground">
      {!studioReady ? <EditorProjectLoader /> : null}

      <div
        className={cn(
          'flex min-h-0 flex-1 flex-col overflow-hidden',
          !studioReady && 'invisible',
        )}
        aria-hidden={!studioReady}
      >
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
          statusClass={statusClass}
          isForkedBuiltinTemplate={isForkedBuiltinTemplate}
          forkTemplateName={forkTemplateName}
          isEditingGalleryTemplate={isEditingGalleryTemplate}
          onCreateNew={() => void createNew()}
          onSave={() => {
            if (!isLoggedIn) {
              goToLogin()
              return
            }
            if (isEditingGalleryTemplate) {
              void saveGalleryTemplate()
              return
            }
            void saveProject()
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

        <main className="flex-1 min-h-0 flex overflow-hidden">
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
            exportPanel={
              <EditorExportPanel
                visualizerRef={visualizerRef}
                projectAspectRatio={settings.aspectRatio}
                onStopExport={() => void visualizerRef.current?.stopExportEarly()}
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

          <section className="flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden">
            <div
              data-tour="canvas"
              className="studio-canvas-frame flex-[1.4] min-h-0 flex flex-col overflow-hidden"
            >
              <div className="flex-1 min-h-0 min-w-0 flex overflow-hidden">
                <EditorCanvasTools
                  value={settings.aspectRatio}
                  onChange={(aspectRatio) => onSettingsPatch({ aspectRatio })}
                  visualizerRef={visualizerRef}
                  onToggleFullscreen={() => void visualizerRef.current?.toggleFullscreen()}
                />
                <div className="relative flex-1 min-h-0 min-w-0">
                  <MusicVisualizer
                    ref={visualizerRef}
                    audioUrl={DEFAULT_TRACK_URL}
                    preset={preset}
                    settings={settings}
                    showControls={false}
                    className="h-full min-h-0"
                    showThirdsGrid={thirdsGridVisible}
                    layerSnapEnabled={layerSnapEnabled}
                    onReady={() => setVisualizerReady(true)}
                    onLayerSelect={(layerId) => onSettingsPatch({ selectedLayerId: layerId })}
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
    </div>
  )
}

export default function EditorPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh flex items-center justify-center bg-background text-sm text-muted-foreground">
          Loading editor…
        </div>
      }
    >
      <EditorPageContent />
    </Suspense>
  )
}
