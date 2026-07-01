'use client'

import Link from 'next/link'
import { AudioWaveform, Upload } from 'lucide-react'
import { AuthNav } from '@/components/auth/AuthNav'
import { ProjectMenu } from '@/components/visualizer/ProjectMenu'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { StoredProjectMeta } from '@/utils/projectStore'

interface EditorHeaderProps {
  projectBusy: boolean
  isDirty: boolean
  isLoggedIn: boolean
  authLoaded: boolean
  currentProjectId: string | null
  canExport: boolean
  exportStatus?: string
  exportProgress?: number
  menuOpen: boolean
  projectName: string
  projectBpm: number
  audioFileName: string
  projects: StoredProjectMeta[]
  projectsLoading: boolean
  saveAsMode: boolean
  statusMessage?: string | null
  statusClass?: string
  onCreateNew: () => void
  onSave: () => void
  onToggleMenu: () => void
  onOpenChange: (open: boolean) => void
  onRenameProject: (event: { id: string; name: string }) => void
  onSetDraftName: (name: string) => void
  onSaveAs: () => void
  onOpenProject: (id: string) => void
  onDelete: (event: { id: string; name: string }) => void
  onLogin: () => void
  onAudioSelect: (file: File) => void
  onProjectBpmChange: (value: number) => void
  onExport: () => void
  onStopExport?: () => void
  isForkedBuiltinTemplate?: boolean
  forkTemplateName?: string | null
  onSaveAsTemplate?: () => void
  onExportTemplateJson?: () => void
}

export function EditorHeader({
  projectBusy,
  isDirty,
  isLoggedIn,
  authLoaded,
  currentProjectId,
  canExport,
  exportStatus,
  exportProgress,
  menuOpen,
  projectName,
  projectBpm,
  audioFileName,
  projects,
  projectsLoading,
  saveAsMode,
  statusMessage,
  statusClass,
  onCreateNew,
  onSave,
  onToggleMenu,
  onOpenChange,
  onRenameProject,
  onSetDraftName,
  onSaveAs,
  onOpenProject,
  onDelete,
  onLogin,
  onAudioSelect,
  onProjectBpmChange,
  onExport,
  onStopExport,
  isForkedBuiltinTemplate,
  forkTemplateName,
  onSaveAsTemplate,
  onExportTemplateJson,
}: EditorHeaderProps) {
  const showSaved = authLoaded && isLoggedIn && currentProjectId && !isDirty && !projectBusy

  return (
    <header
      data-editor-chrome
      className="shrink-0 border-b border-white/[0.08] bg-[#0c0c10]/95 backdrop-blur-md px-4 lg:px-6"
    >
      <div className="h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <span className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-indigo-600 shadow-lg shadow-violet-600/20">
              <AudioWaveform className="size-4 text-white" aria-hidden />
            </span>
            <span className="text-sm font-semibold text-white group-hover:text-white/90 transition-colors hidden sm:inline">
              Music Visualizer
            </span>
          </Link>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={projectBusy}
            className="text-white/60 hover:text-white hover:bg-white/5 hidden md:inline-flex"
            onClick={onCreateNew}
          >
            Create New Project
          </Button>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 flex-wrap justify-end">
          <ProjectMenu
            open={menuOpen}
            onOpenChange={onOpenChange}
            projectName={projectName}
            projectBpm={projectBpm}
            audioFileName={audioFileName}
            projects={projects}
            projectsLoading={projectsLoading}
            busy={projectBusy}
            currentProjectId={currentProjectId}
            isDirty={isDirty}
            saveAsMode={saveAsMode}
            isLoggedIn={isLoggedIn}
            authLoaded={authLoaded}
            onRenameProject={onRenameProject}
            onSetDraftName={onSetDraftName}
            onSaveAs={onSaveAs}
            onOpenProject={onOpenProject}
            onDelete={onDelete}
            onLogin={onLogin}
            onToggle={onToggleMenu}
            onAudioSelect={onAudioSelect}
            onProjectBpmChange={onProjectBpmChange}
            isForkedBuiltinTemplate={isForkedBuiltinTemplate}
            forkTemplateName={forkTemplateName}
            onSaveAsTemplate={onSaveAsTemplate}
            onExportTemplateJson={onExportTemplateJson}
            triggerClassName="border-white/10 bg-white/[0.04] text-white/80 hover:bg-white/[0.08] hover:text-white"
          />

          {showSaved ? (
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-emerald-400/90 px-2">
              <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden />
              Saved
            </span>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="hidden sm:inline-flex text-white/60 hover:text-white hover:bg-white/5 gap-1.5"
              disabled={projectBusy}
              onClick={onSave}
            >
              {isDirty && !projectBusy && (
                <span className="size-1.5 rounded-full bg-amber-400 shrink-0" aria-hidden />
              )}
              {projectBusy ? 'Saving…' : 'Save'}
            </Button>
          )}

          {exportStatus && exportStatus !== 'idle' ? (
            <div className="hidden sm:flex items-center gap-2 min-w-[120px]">
              <div className="flex-1 h-1 rounded-full bg-white/10 overflow-hidden w-20">
                <div
                  className="h-full bg-violet-500 transition-all duration-150"
                  style={{ width: `${(exportProgress ?? 0) * 100}%` }}
                />
              </div>
              <span className="text-[10px] text-white/45 whitespace-nowrap">
                {exportStatus === 'recording' ? 'Recording…' : 'Encoding…'}
              </span>
            </div>
          ) : null}

          {exportStatus === 'recording' && onStopExport ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-rose-400 hover:text-rose-300 hover:bg-rose-500/10"
              onClick={onStopExport}
            >
              Stop
            </Button>
          ) : null}

          <Button
            type="button"
            size="sm"
            disabled={!canExport}
            className="bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white border-0 shadow-lg shadow-violet-600/25 gap-1.5"
            onClick={onExport}
          >
            <Upload className="size-3.5" aria-hidden />
            Export video
          </Button>

          <div className="hidden sm:flex items-center gap-2 pl-1 border-l border-white/10">
            <AuthNav
              variant="text-link"
              className="[&_button]:border-white/15 [&_button]:bg-transparent [&_button]:text-white/70 [&_button]:hover:bg-white/10 [&_button]:hover:text-white"
            />
            <Button
              variant="outline"
              size="sm"
              className="border-violet-500/40 text-violet-200 hover:bg-violet-500/10 hover:text-violet-100"
              asChild
            >
              <Link href="/register">Register</Link>
            </Button>
          </div>
        </div>
      </div>
      {statusMessage ? (
        <p className={cn('pb-2 text-xs text-right', statusClass)}>{statusMessage}</p>
      ) : null}
    </header>
  )
}
