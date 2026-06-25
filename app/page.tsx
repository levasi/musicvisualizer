'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FrequencySpectrumFrame } from '@/types/frequencySpectrum'
import type { MusicVisualizerProject } from '@/types/project'
import type { VisualizerPreset, VisualizerSettings } from '@/types/visualizer'
import { DEFAULT_TRACK_URL, DEFAULT_TRACK_NAME } from '@/utils/defaultTrack'
import { createDefaultProject, DEFAULT_PROJECT_PRESET } from '@/utils/defaultProject'
import { mergeProjectSettings } from '@/utils/projectFile'
import { MusicVisualizer, type MusicVisualizerHandle } from '@/components/visualizer/MusicVisualizer'
import { LayersPanel } from '@/components/visualizer/LayersPanel'
import { ProjectMenu } from '@/components/visualizer/ProjectMenu'
import { AudioPlayer } from '@/components/visualizer/AudioPlayer'
import { AudioFrequencyGraph } from '@/components/visualizer/AudioFrequencyGraph'
import { AuthNav } from '@/components/auth/AuthNav'
import { useVisualizerSettings } from '@/lib/hooks/useVisualizerSettings'
import { useStudioProjects } from '@/lib/hooks/useStudioProjects'

type ExportStatus = 'idle' | 'recording' | 'processing'

function isVisualizerReady(handle: MusicVisualizerHandle | null) {
  const r = handle?.isReady
  return typeof r === 'boolean' ? r : false
}

export default function StudioPage() {
  const starterProject = useMemo(() => createDefaultProject(), [])
  const starterSettings = useMemo(() => mergeProjectSettings(starterProject), [starterProject])

  const visualizerRef = useRef<MusicVisualizerHandle | null>(null)
  const [, setUiTick] = useState(0)

  useEffect(() => {
    document.title = 'Music Visualizer — Cinematic Studio'
    const id = window.setInterval(() => setUiTick((t) => t + 1), 200)
    return () => window.clearInterval(id)
  }, [])

  const { settings, preset, updateSettings, setPreset, loadSettings } =
    useVisualizerSettings(starterSettings)

  const settingsRef = useRef(settings)
  settingsRef.current = settings

  useEffect(() => {
    setPreset(DEFAULT_PROJECT_PRESET)
  }, [setPreset])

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

  function onSettingsPatch(partial: Partial<VisualizerSettings>) {
    updateSettings(partial)
    visualizerRef.current?.updateSettings(partial)
    markDirty()
  }

  function onLayerImage({ layerId, url }: { layerId: string; url: string }) {
    markDirty()
    visualizerRef.current?.loadImage(url, layerId)
  }

  const statusMessage = projectMessage || visualizer?.exportError
  const statusClass =
    projectMessage?.startsWith('Could') ||
    projectMessage?.startsWith('Sign in') ||
    visualizer?.exportError
      ? 'text-red-400'
      : projectMessage?.includes('not embedded') || projectMessage?.includes('Audio was')
        ? 'text-amber-400/90'
        : 'text-gray-500'

  return (
    <div className="studio-shell h-dvh max-h-dvh flex flex-col overflow-hidden bg-[#050508]">
      <header className="shrink-0 border-b border-white/5 px-4 py-3 lg:px-8">
        <div className="max-w-[1800px] mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2 sm:gap-3">
            <h1 className="font-display text-xl font-bold tracking-tight bg-gradient-to-r from-[#ff2d95] to-[#4d9fff] bg-clip-text text-transparent">
              Music Visualizer
            </h1>
            <button
              type="button"
              className="btn-ghost text-sm"
              disabled={projectBusy}
              title="Create a new project"
              onClick={() => void createNew()}
            >
              Create New Project
            </button>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap justify-end">
            <ProjectMenu
              open={menuOpen}
              onOpenChange={setMenuOpen}
              projectName={projectName}
              projectBpm={settings.projectBpm}
              audioFileName={audioFileName}
              projects={projects}
              projectsLoading={projectsLoading}
              busy={projectBusy}
              currentProjectId={currentProjectId}
              isDirty={isDirty}
              saveAsMode={saveAsMode}
              isLoggedIn={isLoggedIn}
              authLoaded={authLoaded}
              onRenameProject={(event) => renameProjectById(event.id, event.name)}
              onSetDraftName={setDraftProjectName}
              onSaveAs={startSaveAs}
              onOpenProject={(id) => void openProject(id)}
              onDelete={(event) => void removeProject(event.id, event.name)}
              onLogin={goToLogin}
              onToggle={() => void toggleMenu()}
              onAudioSelect={(file) => void onFileSelect(file)}
              onProjectBpmChange={(value) => onSettingsPatch({ projectBpm: value })}
            />

            <button
              type="button"
              className="btn-ghost text-sm inline-flex items-center gap-1.5"
              disabled={projectBusy}
              title={
                !authLoaded
                  ? 'Checking account…'
                  : !isLoggedIn
                    ? 'Sign in to save'
                    : saveAsMode
                      ? 'Save as new project'
                      : isDirty
                        ? 'Save changes'
                        : 'Save project'
              }
              onClick={() => {
                if (!isLoggedIn) {
                  goToLogin()
                  return
                }
                void saveProject()
              }}
            >
              {isDirty && !projectBusy && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" aria-hidden="true" />
              )}
              {projectBusy ? 'Saving…' : 'Save'}
            </button>

            {visualizer?.exportStatus && visualizer.exportStatus !== 'idle' ? (
              <div className="hidden sm:flex items-center gap-2 min-w-[140px]">
                <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden w-24">
                  <div
                    className="h-full bg-gradient-to-r from-accent to-accent-glow transition-all duration-150"
                    style={{ width: `${(visualizer.exportProgress ?? 0) * 100}%` }}
                  />
                </div>
                <span className="text-[10px] text-gray-400 whitespace-nowrap">
                  {visualizer.exportStatus === 'recording' ? 'Recording…' : 'Encoding…'}
                </span>
              </div>
            ) : null}

            {visualizer?.exportStatus === 'recording' ? (
              <button
                type="button"
                className="btn-ghost text-sm text-red-300"
                onClick={() => void visualizerRef.current?.stopExportEarly()}
              >
                Stop
              </button>
            ) : null}

            <button
              type="button"
              className="btn-primary text-sm px-4"
              disabled={!canExport}
              title="Export full visualization with audio (WebM)"
              onClick={() => void visualizerRef.current?.exportFullVideo()}
            >
              Export video
            </button>

            <div className="w-px h-6 bg-white/10 hidden sm:block" aria-hidden="true" />

            <AuthNav />
          </div>
        </div>
        {statusMessage ? (
          <p className={`max-w-[1800px] mx-auto mt-2 text-xs text-right ${statusClass}`}>{statusMessage}</p>
        ) : null}
      </header>

      <main className="flex-1 min-h-0 flex flex-col xl:flex-row max-w-[1800px] mx-auto w-full p-3 lg:p-5 gap-3 overflow-hidden">
        <aside className="studio-sidebar-scroll w-full xl:w-[320px] shrink-0 flex flex-col gap-3 min-h-0 max-h-[38vh] xl:max-h-none overflow-y-auto">
          <LayersPanel
            settings={settings}
            className="shrink-0 flex-1 min-h-0"
            onUpdateSettings={onSettingsPatch}
            onLayerImage={onLayerImage}
          />
        </aside>

        <section className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
          <div className="panel flex-1 min-h-0 overflow-hidden relative border-white/10">
            <MusicVisualizer
              ref={visualizerRef}
              audioUrl={DEFAULT_TRACK_URL}
              preset={preset}
              settings={settings}
              showControls={false}
              className="h-full min-h-0"
              onReady={() => setVisualizerReady(true)}
            />
            {!hasAudio ? (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                <p className="text-gray-500 text-sm bg-black/80 px-4 py-2 rounded-lg border border-white/10 backdrop-blur">
                  Upload audio to start the visual engine
                </p>
              </div>
            ) : null}
          </div>

          {visualizer?.state ? (
            <AudioPlayer
              className="shrink-0"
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
          ) : null}

          <div className="studio-sidebar-scroll mb-8">
            <AudioFrequencyGraph
              getFrame={readFrequencyFrame}
              frequencyBands={settings.frequencyBands}
              className="shrink-0"
              onFrequencyBandsChange={(bands) => onSettingsPatch({ frequencyBands: bands })}
            />
          </div>
        </section>
      </main>

      <footer className="shrink-0 border-t border-white/5 px-4 py-2 text-center text-[10px] text-gray-600 space-y-0.5 hidden sm:block" />
    </div>
  )
}
