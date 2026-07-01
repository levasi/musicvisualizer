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
      className="relative z-50 shrink-0 border-b border-border bg-card/95 backdrop-blur-md px-4 lg:px-6"
    >
      <div className="h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary shadow-lg shadow-primary/20">
              <AudioWaveform className="size-4 text-primary-foreground" aria-hidden />
            </span>
            <span className="text-sm font-semibold text-foreground group-hover:text-foreground/90 transition-colors hidden sm:inline">
              Music Visualizer
            </span>
          </Link>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            appButton="editor-create-project"
            disabled={projectBusy}
            className="text-muted-foreground hover:text-foreground hover:bg-accent hidden md:inline-flex"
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
            triggerClassName="border-border bg-muted/30 text-foreground/80 hover:bg-accent hover:text-foreground"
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
              appButton="editor-save"
              className="hidden sm:inline-flex text-muted-foreground hover:text-foreground hover:bg-accent gap-1.5"
              disabled={projectBusy}
              onClick={onSave}
            >
              {isDirty && !projectBusy && authLoaded && isLoggedIn && (
                <span className="size-1.5 rounded-full bg-amber-400 shrink-0" aria-hidden />
              )}
              {projectBusy ? 'Saving…' : authLoaded && !isLoggedIn ? 'Sign in to save' : 'Save'}
            </Button>
          )}

          {exportStatus && exportStatus !== 'idle' ? (
            <div className="hidden sm:flex items-center gap-2 min-w-[120px]">
              <div className="flex-1 h-1 rounded-full bg-muted overflow-hidden w-20">
                <div
                  className="h-full bg-primary transition-all duration-150"
                  style={{ width: `${(exportProgress ?? 0) * 100}%` }}
                />
              </div>
              <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                {exportStatus === 'recording' ? 'Recording…' : 'Encoding…'}
              </span>
            </div>
          ) : null}

          {exportStatus === 'recording' && onStopExport ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              appButton="editor-export-stop"
              onClick={onStopExport}
            >
              Stop
            </Button>
          ) : null}

          <Button
            type="button"
            size="sm"
            appButton="editor-export-video"
            disabled={!canExport}
            className="bg-primary hover:bg-primary/90 text-primary-foreground border-0 shadow-lg shadow-primary/25 gap-1.5"
            onClick={onExport}
          >
            <Upload className="size-3.5" aria-hidden />
            Export video
          </Button>

          <div className="hidden sm:flex items-center gap-2 pl-1 border-l border-border">
            <AuthNav
              variant="text-link"
              loginRedirect="/editor"
              className="[&_button]:border-border [&_button]:bg-transparent [&_button]:text-muted-foreground [&_button]:hover:bg-accent [&_button]:hover:text-foreground"
            />
            <Button
              variant="outline"
              size="sm"
              appButton="editor-register"
              className="border-primary/40 text-primary hover:bg-primary/10 hover:text-primary-foreground"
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
