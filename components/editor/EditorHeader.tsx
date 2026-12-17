'use client'

import Link from 'next/link'
import { AudioWaveform, HelpCircle, Loader2, Save, Upload } from 'lucide-react'
import { AuthNav } from '@/components/auth/AuthNav'
import { ProjectMenu } from '@/components/visualizer/ProjectMenu/ProjectMenu'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { EditorThemeDropdown } from '@/components/editor/EditorThemeDropdown'
import { copy } from '@/content/copy'
import { cn } from '@/lib/utils'
import type { StoredProjectMeta } from '@/features/project/projectStore'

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
  statusTone?: 'default' | 'error' | 'warn'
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
  onStartTour?: () => void
  onExport?: () => void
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
  statusTone = 'default',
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
  onStartTour,
  onExport,
}: EditorHeaderProps) {
  const saveLabel = isEditingGalleryTemplate
    ? copy.editor.header.saveTemplate
    : copy.common.save
  const saveTooltip = !studioReady
    ? copy.common.loading
    : isDirty
      ? copy.editor.header.saveShortcutTitle
      : currentProjectId
        ? copy.editor.header.allChangesSaved
        : copy.editor.header.noChangesToSave

  return (
    <header data-editor-chrome className="editor-header">
      <div className="editor-header-inner">
        <div className="editor-header-brand">
          <Link href="/" className="editor-header-brand-link">
            <span className="editor-header-brand-mark">
              <AudioWaveform aria-hidden />
            </span>
            <span className="editor-header-brand-name">{copy.brand.name}</span>
          </Link>
        </div>

        <div className="editor-header-actions">
          {statusMessage ? (
            <span
              className={cn(
                'editor-header-status',
                statusTone === 'error' && 'editor-header-status-error',
                statusTone === 'warn' && 'editor-header-status-warn',
              )}
            >
              {statusMessage}
            </span>
          ) : null}
          <div data-tour="project-save" className="editor-header-project">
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
              onCreateNew={onCreateNew}
              onToggle={onToggleMenu}
              isForkedBuiltinTemplate={isForkedBuiltinTemplate}
              forkTemplateName={forkTemplateName}
              onSaveAsTemplate={isAdmin ? onSaveAsTemplate : undefined}
              onExportTemplateJson={isAdmin ? onExportTemplateJson : undefined}
            />

            {isLoggedIn ? (
              // One button for every state, so saving never swaps in a differently styled control.
              <Tooltip>
                <TooltipTrigger asChild>
                  {/* A disabled button ignores the pointer, so the wrapper is what gets hovered. */}
                  <span className="editor-header-desktop-only">
                    <Button
                      type="button"
                      variant="default"
                      size="sm"
                      appButton="editor-save"
                      disabled={projectBusy || !studioReady || !isDirty}
                      aria-busy={projectBusy || !studioReady || undefined}
                      onClick={onSave}
                    >
                      {/* The label never changes; only the icon turns into a spinner while the editor is
                          loading or a save is running. */}
                      {projectBusy || !studioReady ? (
                        <Loader2 className="ui-btn-spinner" aria-hidden />
                      ) : (
                        <Save aria-hidden />
                      )}
                      {saveLabel}
                    </Button>
                  </span>
                </TooltipTrigger>
                <TooltipContent side="bottom">{saveTooltip}</TooltipContent>
              </Tooltip>
            ) : authLoaded ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                appButton="editor-sign-in-to-save"
                className="editor-header-desktop-only"
                disabled={!studioReady}
                onClick={() => onLogin()}
              >
                {copy.editor.header.signInToSave}
              </Button>
            ) : null}
          </div>

          {onExport ? (
            <Button
              type="button"
              variant="cta"
              size="sm"
              appButton="editor-export"
              data-tour="export-header"
              disabled={!studioReady}
              aria-label={copy.common.export}
              onClick={onExport}
            >
              <Upload className="editor-header-icon-sm" aria-hidden />
              <span className="editor-header-desktop-only">{copy.common.export}</span>
            </Button>
          ) : null}

          <div className="editor-header-tools">
            <EditorThemeDropdown />
            {onStartTour ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    appButton="editor-tour-help"
                    aria-label={copy.editor.header.takeATour}
                    disabled={!studioReady}
                    onClick={onStartTour}
                  >
                    <HelpCircle className="editor-header-icon" aria-hidden />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">{copy.editor.header.takeATour}</TooltipContent>
              </Tooltip>
            ) : null}
            <AuthNav variant="text-link" />
          </div>
        </div>
      </div>
    </header>
  )
}
