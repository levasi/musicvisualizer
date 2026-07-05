'use client'

import Link from 'next/link'
import { AudioWaveform } from 'lucide-react'
import { AuthNav } from '@/components/auth/AuthNav'
import { ProjectMenu } from '@/components/visualizer/ProjectMenu'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { StoredProjectMeta } from '@/utils/projectStore'

interface EditorHeaderProps {
  projectBusy: boolean
  studioReady?: boolean
  isDirty: boolean
  isLoggedIn: boolean
  isAdmin?: boolean
  authLoaded: boolean
  currentProjectId: string | null
  menuOpen: boolean
  projectName: string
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
  isForkedBuiltinTemplate?: boolean
  forkTemplateName?: string | null
  isEditingGalleryTemplate?: boolean
  onSaveAsTemplate?: () => void
  onExportTemplateJson?: () => void
}

export function EditorHeader({
  projectBusy,
  studioReady = true,
  isDirty,
  isLoggedIn,
  isAdmin = false,
  authLoaded,
  currentProjectId,
  menuOpen,
  projectName,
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
  isForkedBuiltinTemplate,
  forkTemplateName,
  isEditingGalleryTemplate = false,
  onSaveAsTemplate,
  onExportTemplateJson,
}: EditorHeaderProps) {
  const showSaved =
    authLoaded &&
    isLoggedIn &&
    (currentProjectId || isEditingGalleryTemplate) &&
    !isDirty &&
    !projectBusy
  const saveLabel = isEditingGalleryTemplate ? 'Save template' : 'Save'

  return (
    <header
      data-editor-chrome
      className="relative z-50 shrink-0 border-b border-border backdrop-blur-md px-1 lg:px-1"
    >
      <div className="h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <span className="flex size-10 items-center justify-center rounded-lg bg-primary shadow-lg shadow-primary/20">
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
          {statusMessage ? (
            <span className={cn('hidden sm:inline text-xs max-w-[14rem] truncate', statusClass)}>
              {statusMessage}
            </span>
          ) : null}
          <ProjectMenu
            open={menuOpen}
            onOpenChange={onOpenChange}
            projectName={projectName}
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
            isForkedBuiltinTemplate={isForkedBuiltinTemplate}
            forkTemplateName={forkTemplateName}
            onSaveAsTemplate={isAdmin ? onSaveAsTemplate : undefined}
            onExportTemplateJson={isAdmin ? onExportTemplateJson : undefined}
            triggerClassName="border-border bg-muted/30 text-foreground/80 hover:bg-accent hover:text-foreground"
          />

          {showSaved ? (
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-emerald-400/90 px-2">
              <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden />
              Saved
            </span>
          ) : isLoggedIn ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              appButton="editor-save"
              className="hidden sm:inline-flex text-muted-foreground hover:text-foreground hover:bg-accent gap-1.5"
              disabled={projectBusy || !studioReady}
              onClick={onSave}
            >
              {isDirty && !projectBusy && studioReady && (
                <span className="size-1.5 rounded-full bg-amber-400 shrink-0" aria-hidden />
              )}
              {projectBusy ? 'Saving…' : !studioReady ? 'Loading…' : saveLabel}
            </Button>
          ) : null}

          <div className="hidden sm:flex items-center gap-2 pl-1">
            <AuthNav
              variant="text-link"
              loginRedirect="/editor"
              className="[&_button]:border-border [&_button]:bg-transparent [&_button]:text-muted-foreground [&_button]:hover:bg-accent [&_button]:hover:text-foreground"
            />
          </div>
        </div>
      </div>
    </header>
  )
}
