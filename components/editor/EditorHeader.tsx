'use client'

import Link from 'next/link'
import { AudioWaveform, HelpCircle, Upload } from 'lucide-react'
import { AuthNav } from '@/components/auth/AuthNav'
import { ProjectMenu } from '@/components/visualizer/ProjectMenu'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { EditorThemeDropdown } from '@/components/editor/EditorThemeDropdown'
import { copy } from '@/content/copy'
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
  const showSaved =
    authLoaded &&
    isLoggedIn &&
    (currentProjectId || isEditingGalleryTemplate) &&
    !isDirty &&
    !projectBusy
  const saveLabel = isEditingGalleryTemplate
    ? copy.editor.header.saveTemplate
    : copy.common.save

  return (
    <header data-editor-chrome className="editor-header">
      <div className="editor-header__inner">
        <div className="editor-header__brand">
          <Link href="/" className="editor-header__brand-link">
            <span className="editor-header__brand-mark">
              <AudioWaveform aria-hidden />
            </span>
            <span className="editor-header__brand-name">{copy.brand.name}</span>
          </Link>
        </div>

        <div className="editor-header__actions">
          {statusMessage ? (
            <span
              className={cn(
                'editor-header__status',
                statusTone === 'error' && 'editor-header__status--error',
                statusTone === 'warn' && 'editor-header__status--warn',
              )}
            >
              {statusMessage}
            </span>
          ) : null}
          <div data-tour="project-save" className="editor-header__project">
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

            {showSaved ? (
              <span className="editor-header__saved">
                <span className="editor-header__dot editor-header__dot--saved" aria-hidden />
                {copy.common.saved}
              </span>
            ) : isLoggedIn ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                appButton="editor-save"
                className="editor-header__desktop-only"
                disabled={projectBusy || !studioReady || !isDirty}
                title={
                  isDirty
                    ? copy.editor.header.saveShortcutTitle
                    : copy.editor.header.noChangesToSave
                }
                onClick={onSave}
              >
                {isDirty && !projectBusy && studioReady && (
                  <span className="editor-header__dot editor-header__dot--dirty" aria-hidden />
                )}
                {projectBusy
                  ? copy.common.saving
                  : !studioReady
                    ? copy.common.loading
                    : saveLabel}
              </Button>
            ) : authLoaded ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                appButton="editor-sign-in-to-save"
                className="editor-header__desktop-only"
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
              <Upload className="editor-header__icon-sm" aria-hidden />
              <span className="editor-header__desktop-only">{copy.common.export}</span>
            </Button>
          ) : null}

          <div className="editor-header__tools">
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
                    <HelpCircle className="editor-header__icon" aria-hidden />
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
