'use client'

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import type { MusicVisualizerProject } from '@/types/project'
import type { VisualizerSettings } from '@/types/visualizer'
import { DEFAULT_TRACK_URL, DEFAULT_TRACK_NAME } from '@/utils/defaultTrack'
import { createProjectFromTemplate, getStudioTemplate } from '@/utils/templates'
import { mergeProjectSettings } from '@/utils/projectFile'
import { updateLayer } from '@/utils/layers'
import { MusicVisualizer, type MusicVisualizerHandle } from '@/components/visualizer/MusicVisualizer'
import { LayersPanel } from '@/components/visualizer/LayersPanel'
import { AudioPlayer } from '@/components/visualizer/AudioPlayer'
import { AudioFrequencyGraph } from '@/components/visualizer/AudioFrequencyGraph'
import { EditorHeader } from '@/components/editor/EditorHeader'
import { EditorSidebar } from '@/components/editor/EditorSidebar'
import { EditorExportPanel } from '@/components/editor/EditorExportPanel'
import { EditorAudioPanel } from '@/components/editor/EditorAudioPanel'
import { EditorCanvasTools } from '@/components/editor/EditorCanvasTools'
import { ExportTemplateDialog } from '@/components/editor/ExportTemplateDialog'
import { useVisualizerSettings } from '@/lib/hooks/useVisualizerSettings'
import { useStudioProjects } from '@/lib/hooks/useStudioProjects'
import { useMobileDetection } from '@/lib/hooks/useMobileDetection'
import { cn } from '@/lib/utils'

function isVisualizerReady(handle: MusicVisualizerHandle | null) {
  const r = handle?.isReady
  return typeof r === 'boolean' ? r : false
}

function MobileEditorNotice() {
  return (
    <div className="studio-editor studio-shell h-dvh max-h-dvh flex items-center justify-center bg-background text-foreground p-6">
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
      <div className="studio-editor studio-shell h-dvh max-h-dvh flex items-center justify-center bg-background text-foreground">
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
  const activeTemplateId = projectId ? null : templateId
  const [exportDialogOpen, setExportDialogOpen] = useState(false)

  const template = useMemo(() => getStudioTemplate(activeTemplateId), [activeTemplateId])
  const starterProject = useMemo(() => createProjectFromTemplate(activeTemplateId), [activeTemplateId])
  const starterSettings = useMemo(() => mergeProjectSettings(starterProject), [starterProject])

  const visualizerRef = useRef<MusicVisualizerHandle | null>(null)
  const [, setUiTick] = useState(0)

  useEffect(() => {
    document.title = 'Editor — Music Visualizer'
    const id = window.setInterval(() => setUiTick((t) => t + 1), 200)
    return () => window.clearInterval(id)
  }, [])

  const { settings, preset, updateSettings, setPreset, loadSettings } =
    useVisualizerSettings(starterSettings)

  const settingsRef = useRef(settings)
  settingsRef.current = settings

  useEffect(() => {
    setPreset(template.preset)
  }, [setPreset, template.preset])

  const [hasAudio, setHasAudio] = useState(true)
  const [visualizerReady, setVisualizerReady] = useState(false)

  const visualizer = visualizerRef.current

  const audioFileName = visualizer?.fileName || DEFAULT_TRACK_NAME

  const readFrequencyFrame = useCallback(() => {
    return visualizerRef.current?.getFrequencyFrame() ?? null
  }, [])

  const syncVisualizerSettings = useCallback(() => {
    visualizerRef.current?.updateSettings({ ...settingsRef.current })
  }, [])

  const applyLoadedProject = useCallback(
    async (project: MusicVisualizerProject) => {
      const next = mergeProjectSettings(project)
      loadSettings(next)
      setPreset(project.preset)
      syncVisualizerSettings()
      visualizerRef.current?.setPreset(project.preset)
      await visualizerRef.current?.applyProject(project)
      setHasAudio(!!project.audio)
    },
    [loadSettings, setPreset, syncVisualizerSettings],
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
    isLoggedIn,
    authLoaded,
    saveAsTemplate,
    exportTemplateJson,
    sourceTemplateId,
    isForkedBuiltinTemplate,
    markDirty,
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
    loadSettings,
    setPreset,
    syncVisualizerSettings,
    applyLoadedProject,
    initialTemplateId: activeTemplateId,
    initialProjectId: projectId,
    onNewProject: () => {
      setHasAudio(true)
    },
  })

  const canExport = useMemo(() => {
    const v = visualizerRef.current
    if (!v) return false
    return isVisualizerReady(v) && (v.exportStatus ?? 'idle') === 'idle'
  }, [visualizer])

  async function onFileSelect(file: File) {
    setHasAudio(true)
    markDirty()
    await visualizerRef.current?.loadFile(file)
  }

  const onSettingsPatch = useCallback(
    (partial: Partial<VisualizerSettings>) => {
      updateSettings(partial)
      visualizerRef.current?.updateSettings(partial)
      markDirty()
    },
    [markDirty, updateSettings],
  )

  function onLayerImage({ layerId, url }: { layerId: string; url: string }) {
    markDirty()
    visualizerRef.current?.loadImage(url, layerId)
  }

  const statusMessage = projectMessage || visualizer?.exportError
  const statusClass = cn(
    projectMessage?.startsWith('Could') ||
      projectMessage?.startsWith('Sign in') ||
      visualizer?.exportError
      ? 'text-rose-400'
      : projectMessage?.includes('not embedded') || projectMessage?.includes('Audio was')
        ? 'text-amber-400'
        : 'text-muted-foreground',
  )

  const forkTemplateName = sourceTemplateId ? getStudioTemplate(sourceTemplateId).name : null

  return (
    <div className="studio-editor studio-shell h-dvh max-h-dvh flex flex-col overflow-hidden text-foreground">
      <EditorHeader
        projectBusy={projectBusy}
        isDirty={isDirty}
        isLoggedIn={isLoggedIn}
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
        onCreateNew={() => void createNew()}
        onSave={() => {
          if (!isLoggedIn) {
            goToLogin()
            return
          }
          void saveProject()
        }}
        onToggleMenu={() => void toggleMenu()}
        onOpenChange={setMenuOpen}
        onRenameProject={(event) => renameProjectById(event.id, event.name)}
        onSetDraftName={setDraftProjectName}
        onSaveAs={startSaveAs}
        onSaveAsTemplate={() => void saveAsTemplate()}
        onExportTemplateJson={() => setExportDialogOpen(true)}
        onOpenProject={(id) => void openProject(id)}
        onDelete={(event) => void removeProject(event.id, event.name)}
        onLogin={goToLogin}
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
          audioPanel={
            <EditorAudioPanel
              audioFileName={audioFileName}
              projectBpm={settings.projectBpm}
              onAudioSelect={(file) => void onFileSelect(file)}
              onProjectBpmChange={(value) => onSettingsPatch({ projectBpm: value })}
            />
          }
          exportPanel={
            <EditorExportPanel
              canExport={canExport}
              exportStatus={visualizer?.exportStatus}
              exportProgress={visualizer?.exportProgress}
              exportError={visualizer?.exportError}
              onExport={() => void visualizerRef.current?.exportFullVideo()}
              onStopExport={() => void visualizerRef.current?.stopExportEarly()}
            />
          }
        >
          <LayersPanel
            settings={settings}
            variant="studio"
            className="min-h-0"
            onUpdateSettings={onSettingsPatch}
            onLayerImage={onLayerImage}
          />
        </EditorSidebar>

        <section className="flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden">
          <div className="studio-canvas-frame flex-[1.4] min-h-0 flex flex-col overflow-hidden">
            <div className="flex-1 min-h-0 min-w-0 relative">
              <EditorCanvasTools
                value={settings.aspectRatio}
                onChange={(aspectRatio) => onSettingsPatch({ aspectRatio })}
                isFullscreen={visualizer?.isFullscreen ?? false}
                isFullscreenSupported={visualizer?.isFullscreenSupported ?? false}
                onToggleFullscreen={() => void visualizerRef.current?.toggleFullscreen()}
              />
              <MusicVisualizer
                ref={visualizerRef}
                audioUrl={DEFAULT_TRACK_URL}
                preset={preset}
                settings={settings}
                showControls={false}
                className="h-full min-h-0"
                onReady={() => setVisualizerReady(true)}
                onLayerSelect={(layerId) => onSettingsPatch({ selectedLayerId: layerId })}
                onLayerTransform={(layerId, patch) => {
                  onSettingsPatch({
                    layers: updateLayer(settingsRef.current.layers ?? [], layerId, patch),
                  })
                }}
              />
              {!hasAudio ? (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                  <p className="text-sm text-muted-foreground bg-card/90 px-4 py-2 rounded-lg border border-border backdrop-blur">
                    Upload audio to start the visual engine
                  </p>
                </div>
              ) : null}
            </div>
          </div>

          {visualizer?.state ? (
            <div
              data-editor-chrome
              className="shrink-0 flex flex-col max-h-[min(34vh,360px)] overflow-y-auto studio-sidebar-scroll"
            >
              <AudioPlayer
                variant="studio"
                isPlaying={visualizer.state.isPlaying}
                isReady={visualizer.state.isReady}
                currentTime={visualizer.state.currentTime}
                duration={visualizer.state.duration}
                progress={visualizer.state.progress}
                fileName={visualizer.fileName ?? ''}
                volume={visualizer.playbackVolume ?? 1}
                muted={visualizer.playbackMuted ?? false}
                onPlay={() => void visualizerRef.current?.play?.()}
                onPause={() => visualizerRef.current?.pause?.()}
                onRestart={() => visualizerRef.current?.restart?.()}
                onSeek={(ratio) => visualizerRef.current?.seek?.(ratio)}
                onVolumeChange={(value) => visualizerRef.current?.setPlaybackVolume?.(value)}
                onToggleMute={() => visualizerRef.current?.togglePlaybackMute?.()}
              />

              <AudioFrequencyGraph
                theme="dark"
                getFrame={readFrequencyFrame}
                frequencyBands={settings.frequencyBands}
                onFrequencyBandsChange={(bands) => onSettingsPatch({ frequencyBands: bands })}
                spectrumBandHalfWidthLog={settings.spectrumBandHalfWidthLog}
                onSpectrumBandHalfWidthLogChange={(value) =>
                  onSettingsPatch({ spectrumBandHalfWidthLog: value })
                }
              />
            </div>
          ) : null}
        </section>
      </main>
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
