'use client'

import { useEffect, useRef, useState } from 'react'
import type { StoredProjectMeta } from '@/utils/projectStore'
import { AudioUploader } from '@/components/visualizer/AudioUploader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

export interface ProjectMenuProps {
  open: boolean
  projects: StoredProjectMeta[]
  projectsLoading: boolean
  busy: boolean
  currentProjectId: string | null
  projectName: string
  projectBpm: number
  audioFileName: string
  isDirty: boolean
  saveAsMode: boolean
  isLoggedIn: boolean
  authLoaded: boolean
  onOpenChange: (open: boolean) => void
  onToggle: () => void
  onSaveAs: () => void
  onOpenProject: (id: string) => void
  onRenameProject: (payload: { id: string; name: string }) => void
  onSetDraftName: (name: string) => void
  onDelete: (payload: { id: string; name: string }) => void
  onLogin: () => void
  onAudioSelect: (file: File) => void
  onProjectBpmChange: (value: number) => void
  triggerClassName?: string
  isForkedBuiltinTemplate?: boolean
  forkTemplateName?: string | null
  onSaveAsTemplate?: () => void
  onExportTemplateJson?: () => void
}

function formatWhen(iso: string) {
  const d = new Date(iso)
  const now = new Date()
  const sameDay = d.toDateString() === now.toDateString()
  if (sameDay) {
    return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  }
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function isConfirmDialogTarget(target: EventTarget | null) {
  return target instanceof Element && !!target.closest('[data-confirm-dialog]')
}

export function ProjectMenu({
  open,
  projects,
  projectsLoading,
  busy,
  currentProjectId,
  projectName,
  projectBpm,
  audioFileName,
  isDirty,
  saveAsMode,
  isLoggedIn,
  authLoaded,
  onOpenChange,
  onToggle,
  onSaveAs,
  onOpenProject,
  onRenameProject,
  onSetDraftName,
  onDelete,
  onLogin,
  onAudioSelect,
  onProjectBpmChange,
  triggerClassName,
  isForkedBuiltinTemplate,
  forkTemplateName,
  onSaveAsTemplate,
  onExportTemplateJson,
}: ProjectMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)
  const editInputRef = useRef<HTMLInputElement>(null)

  const [editingKey, setEditingKey] = useState<string | null>(null)
  const [draftName, setDraftName] = useState('')

  const isEditingDraft = editingKey === 'draft'

  function focusEditInput() {
    requestAnimationFrame(() => {
      editInputRef.current?.focus()
    })
  }

  function renameKeyForCurrentProject() {
    return currentProjectId ?? 'draft'
  }

  function startRename(key: string, name: string, e: React.MouseEvent) {
    e.stopPropagation()
    setEditingKey(key)
    setDraftName(name)
    focusEditInput()
  }

  function cancelRename() {
    setEditingKey(null)
    setDraftName('')
  }

  function commitRename() {
    const key = editingKey
    if (!key) return
    const name = draftName.trim() || 'Untitled project'
    if (key === 'draft') {
      onSetDraftName(name)
      cancelRename()
      return
    }
    if (!isLoggedIn) {
      onLogin()
      cancelRename()
      return
    }
    onRenameProject({ id: key, name })
    cancelRename()
  }

  function onEditKeydown(e: React.KeyboardEvent) {
    if (e.key === 'Enter') {
      e.preventDefault()
      commitRename()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      cancelRename()
    }
  }

  function closeMenu() {
    onOpenChange(false)
  }

  function onSaveAsClick() {
    if (!isLoggedIn) {
      onLogin()
      closeMenu()
      return
    }
    onSaveAs()
  }

  function onBpmInput(event: React.ChangeEvent<HTMLInputElement>) {
    const raw = Number(event.target.value)
    const bpm = Number.isFinite(raw) ? Math.max(0, Math.min(200, Math.round(raw))) : 0
    onProjectBpmChange(bpm)
  }

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (isConfirmDialogTarget(e.target)) return
      const el = menuRef.current
      if (!el || el.contains(e.target as Node)) return
      onOpenChange(false)
    }
    document.addEventListener('click', onDocClick)
    return () => document.removeEventListener('click', onDocClick)
  }, [onOpenChange])

  useEffect(() => {
    if (!open) cancelRename()
  }, [open])

  const renderEditControls = (inputClass: string, iconClass: string) => (
    <>
      <Input
        ref={editInputRef}
        type="text"
        className={inputClass}
        value={draftName}
        placeholder="Project name"
        disabled={busy}
        onChange={(e) => setDraftName(e.target.value)}
        onKeyDown={onEditKeydown}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        appButton="project-rename-apply"
        disabled={busy}
        onClick={commitRename}
      >
        <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        appButton="project-rename-cancel"
        className="shrink-0 text-muted-foreground"
        title="Cancel"
        disabled={busy}
        onClick={cancelRename}
      >
        <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </Button>
    </>
  )

  return (
    <div ref={menuRef} className="relative shrink-0">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        appButton="project-menu-trigger"
        className={cn(
          'inline-flex items-center gap-1.5 max-w-[min(100vw-10rem,220px)]',
          triggerClassName,
        )}
        aria-haspopup="menu"
        aria-expanded={open}
        title="Project settings"
        onClick={(e) => {
          e.stopPropagation()
          onToggle()
        }}
      >
        {isDirty && (
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" aria-hidden="true" />
        )}
        <span>Project settings</span>
        <svg
          className={['w-3 h-3 shrink-0 text-muted-foreground transition-transform', open ? 'rotate-180' : ''].join(' ')}
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.168l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z"
            clipRule="evenodd"
          />
        </svg>
      </Button>

      {open && (
        <div
          className="absolute right-0 top-full mt-2 z-50 w-[22rem] max-w-[min(100vw-2rem,22rem)] rounded-xl border bg-popover shadow-xl overflow-hidden"
          role="menu"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-3 py-2 border-b border-border">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Project settings</p>
            {!authLoaded && (
              <p className="text-[10px] text-muted-foreground mt-1">Checking account…</p>
            )}
            {authLoaded && isLoggedIn && saveAsMode && (
              <p className="text-[10px] text-amber-600 mt-1">
                Save as new — next save creates a separate project.
              </p>
            )}
            {authLoaded && isLoggedIn && !saveAsMode && isDirty && (
              <p className="text-[10px] text-muted-foreground mt-1">Unsaved changes</p>
            )}
            {isForkedBuiltinTemplate && (
              <p className="text-[10px] text-violet-300/90 mt-1">
                Editing a copy of {forkTemplateName ?? 'this template'} — save to keep it in your
                account.
              </p>
            )}
          </div>

          <div className="px-3 py-2.5 border-b border-border">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-2">Name</p>
            {isEditingDraft || editingKey === currentProjectId ? (
              <div className="flex items-center gap-1.5">
                {renderEditControls('text-sm w-48 max-w-full', 'w-4 h-4')}
              </div>
            ) : (
              <div className="flex items-center gap-1">
                <p className="text-sm text-foreground font-medium whitespace-nowrap" title={projectName}>
                  {projectName}
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  appButton="project-rename-current"
                  className="shrink-0 text-muted-foreground"
                  title="Rename"
                  disabled={busy}
                  onClick={(e) => startRename(renameKeyForCurrentProject(), projectName, e)}
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10"
                    />
                  </svg>
                </Button>
              </div>
            )}
          </div>

          <div className="px-3 py-2.5 border-b border-border space-y-2">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-2">Audio</p>
              {audioFileName && (
                <p className="text-[10px] text-muted-foreground mb-2 truncate" title={audioFileName}>
                  Current: {audioFileName}
                </p>
              )}
              <AudioUploader compact onSelect={onAudioSelect} />
            </div>

            <Label className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-muted-foreground font-normal">
              <span className="flex items-center justify-between gap-2">
                <span>BPM</span>
                <span className="text-[10px] normal-case tracking-normal text-muted-foreground">0 = auto</span>
              </span>
              <Input
                type="number"
                min={0}
                max={200}
                step={1}
                className="text-sm normal-case tracking-normal"
                value={projectBpm}
                placeholder="Auto"
                onChange={onBpmInput}
              />
            </Label>
          </div>

          <div className="p-1.5 flex flex-col gap-0.5 border-b border-border">
            {isLoggedIn ? (
              <Button
                type="button"
                variant="ghost"
                role="menuitem"
                appButton="project-save-as"
                className="w-full justify-start px-3 py-2 text-sm text-foreground hover:text-foreground whitespace-nowrap"
                disabled={busy}
                onClick={onSaveAsClick}
              >
                Save as…
              </Button>
            ) : null}
            {isLoggedIn && onSaveAsTemplate ? (
              <Button
                type="button"
                variant="ghost"
                role="menuitem"
                appButton="project-save-as-template"
                className="w-full justify-start px-3 py-2 text-sm text-foreground hover:text-foreground whitespace-nowrap"
                disabled={busy}
                onClick={() => {
                  onSaveAsTemplate()
                  closeMenu()
                }}
              >
                Save as template
              </Button>
            ) : null}
            {onExportTemplateJson ? (
              <Button
                type="button"
                variant="ghost"
                role="menuitem"
                appButton="project-export-template-json"
                className="w-full justify-start px-3 py-2 text-sm text-foreground hover:text-foreground whitespace-nowrap"
                disabled={busy}
                onClick={() => {
                  onExportTemplateJson()
                }}
              >
                Export template JSON
              </Button>
            ) : null}
          </div>

          {isLoggedIn && (
            <div className="px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-2">Your projects</p>
              {projectsLoading && <p className="text-xs text-muted-foreground py-2">Loading…</p>}
              {!projectsLoading && projects.length === 0 && (
                <p className="text-xs text-muted-foreground py-2">No saved projects yet.</p>
              )}
              {!projectsLoading && projects.length > 0 && (
                <ul className="max-h-52 overflow-y-auto studio-sidebar-scroll divide-y divide-border">
                  {projects.map((item) => (
                    <li key={item.id} className="flex items-center gap-0.5 py-1">
                      {editingKey === item.id ? (
                        <>
                          {renderEditControls('text-sm w-40 max-w-full', 'w-3.5 h-3.5')}
                        </>
                      ) : (
                        <>
                          <Button
                            type="button"
                            variant="ghost"
                            appButton="project-open"
                            className={cn(
                              'flex-1 min-w-0 justify-start h-auto px-2 py-1.5 text-sm',
                              item.id === currentProjectId
                                ? 'bg-muted text-foreground'
                                : 'text-foreground hover:text-foreground',
                            )}
                            disabled={busy}
                            onClick={() => onOpenProject(item.id)}
                          >
                            <span className="block truncate font-medium">{item.name}</span>
                            <span className="text-[10px] text-muted-foreground">{formatWhen(item.savedAt)}</span>
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            appButton="project-rename-saved"
                            className="shrink-0 text-muted-foreground"
                            disabled={busy}
                            title="Rename"
                            onClick={(e) => startRename(item.id, item.name, e)}
                          >
                            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10"
                              />
                            </svg>
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            appButton="project-delete-saved"
                            className="shrink-0 text-destructive/80 hover:text-destructive"
                            disabled={busy}
                            title="Delete"
                            onClick={(e) => {
                              e.stopPropagation()
                              onDelete({ id: item.id, name: item.name })
                            }}
                          >
                            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                              />
                            </svg>
                          </Button>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
