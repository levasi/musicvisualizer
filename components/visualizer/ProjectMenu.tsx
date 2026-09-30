'use client'

import { useEffect, useRef, useState } from 'react'
import type { StoredProjectMeta } from '@/utils/projectStore'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

export interface ProjectMenuProps {
  open: boolean
  projects: StoredProjectMeta[]
  projectsLoading: boolean
  busy: boolean
  currentProjectId: string | null
  projectName: string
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
  onCreateNew?: () => void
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
  return (
    target instanceof Element &&
    (!!target.closest('[data-confirm-dialog]') ||
      !!target.closest('[data-duplicate-project-dialog]') ||
      !!target.closest('[data-name-prompt-dialog]'))
  )
}

export function ProjectMenu({
  open,
  projects,
  projectsLoading,
  busy,
  currentProjectId,
  projectName,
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
  onCreateNew,
  triggerClassName,
  isForkedBuiltinTemplate,
  forkTemplateName,
  onSaveAsTemplate,
  onExportTemplateJson,
}: ProjectMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)
  const editInputRef = useRef<HTMLInputElement>(null)
  const editingKeyRef = useRef<string | null>(null)

  const [editingKey, setEditingKey] = useState<string | null>(null)
  const [draftName, setDraftName] = useState('')

  const isEditingCurrent =
    editingKey != null &&
    (editingKey === 'draft' || editingKey === currentProjectId)

  function focusEditInput() {
    requestAnimationFrame(() => {
      editInputRef.current?.focus()
      editInputRef.current?.select()
    })
  }

  function renameKeyForCurrentProject() {
    return currentProjectId ?? 'draft'
  }

  function startRename(key: string, name: string, e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    editingKeyRef.current = key
    setEditingKey(key)
    setDraftName(name)
    focusEditInput()
  }

  function cancelRename() {
    editingKeyRef.current = null
    setEditingKey(null)
    setDraftName('')
  }

  function commitRename() {
    const key = editingKeyRef.current ?? editingKey
    if (!key) return
    const typed = editInputRef.current?.value ?? draftName
    const name = typed.trim() || 'Untitled project'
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

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (isConfirmDialogTarget(e.target)) return
      const el = menuRef.current
      if (!el || el.contains(e.target as Node)) return
      onOpenChange(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [onOpenChange])

  useEffect(() => {
    if (!open) cancelRename()
  }, [open])

  const renderEditControls = (compact = false) => (
    <>
      <Input
        ref={editInputRef}
        type="text"
        className={cn('project-menu__edit-input', compact && 'project-menu__edit-input--compact')}
        value={draftName}
        placeholder="Project name"
        disabled={busy}
        onChange={(e) => setDraftName(e.target.value)}
        onKeyDown={onEditKeydown}
        onClick={(e) => e.stopPropagation()}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        appButton="project-rename-apply"
        className="project-menu__edit-action"
        title="Apply name"
        disabled={busy}
        onMouseDown={(e) => {
          // Commit before input blur / menu dismiss can clear editing state.
          e.preventDefault()
          e.stopPropagation()
          commitRename()
        }}
      >
        <svg
          className={compact ? 'icon-xs-svg' : 'icon-sm-svg'}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        appButton="project-rename-cancel"
        className="project-menu__edit-action text-muted-foreground"
        title="Cancel"
        disabled={busy}
        onMouseDown={(e) => {
          e.preventDefault()
          e.stopPropagation()
          cancelRename()
        }}
      >
        <svg
          className={compact ? 'icon-xs-svg' : 'icon-sm-svg'}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </Button>
    </>
  )

  return (
    <div ref={menuRef} className="project-menu">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        appButton="project-menu-trigger"
        className={cn('project-menu__trigger', triggerClassName)}
        aria-haspopup="menu"
        aria-expanded={open}
        title="Project"
        onClick={(e) => {
          e.stopPropagation()
          onToggle()
        }}
      >
        {isDirty && (
          <span className="project-menu__trigger-dot" aria-hidden="true" />
        )}
        <span>Project</span>
        <svg
          className={cn('project-menu__chevron', open && 'project-menu__chevron--open')}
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
          className="project-menu__panel"
          role="menu"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="project-menu__section">
            <p className="studio-section-label">Project</p>
            {!authLoaded && (
              <p className="project-menu__hint">Checking account…</p>
            )}
            {authLoaded && isLoggedIn && saveAsMode && (
              <p className="project-menu__hint project-menu__hint--warn">
                Save as new — next save creates a separate project.
              </p>
            )}
            {authLoaded && isLoggedIn && !saveAsMode && isDirty && (
              <p className="project-menu__hint">Unsaved changes</p>
            )}
            {isForkedBuiltinTemplate && (
              <p className="project-menu__hint project-menu__hint--fork">
                {isLoggedIn
                  ? `Editing a copy of ${forkTemplateName ?? 'this template'} — save to keep it in your account.`
                  : `Editing a copy of ${forkTemplateName ?? 'this template'} — sign in to save it to your account.`}
              </p>
            )}
            {authLoaded && !isLoggedIn && !isForkedBuiltinTemplate && (
              <p className="project-menu__hint">
                Sign in to save this project to your account.
              </p>
            )}
          </div>

          <div className="project-menu__section project-menu__section--name">
            <p className="studio-section-label">Name</p>
            {isEditingCurrent ? (
              <div className="project-menu__edit-row">
                {renderEditControls()}
              </div>
            ) : (
              <div className="project-menu__name-row">
                <p className="project-menu__name" title={projectName}>
                  {projectName}
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  appButton="project-rename-current"
                  className="project-menu__edit-action text-muted-foreground"
                  title="Rename"
                  disabled={busy}
                  onClick={(e) => startRename(renameKeyForCurrentProject(), projectName, e)}
                >
                  <svg className="icon-sm-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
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

          <div className="project-menu__section project-menu__section--actions">
            {authLoaded && !isLoggedIn ? (
              <Button
                type="button"
                variant="ghost"
                role="menuitem"
                appButton="project-sign-in-to-save"
                className="project-menu__menu-btn project-menu__sign-in"
                onClick={() => {
                  onLogin()
                  closeMenu()
                }}
              >
                Sign in to save
              </Button>
            ) : null}
            {onCreateNew ? (
              <Button
                type="button"
                variant="ghost"
                role="menuitem"
                appButton="project-create-new"
                className="project-menu__menu-btn"
                disabled={busy}
                onClick={() => {
                  onCreateNew()
                  closeMenu()
                }}
              >
                Create new
              </Button>
            ) : null}
            {isLoggedIn ? (
              <Button
                type="button"
                variant="ghost"
                role="menuitem"
                appButton="project-save-as"
                className="project-menu__menu-btn"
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
                className="project-menu__menu-btn"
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
                className="project-menu__menu-btn"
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
            <div className="project-menu__projects">
              <p className="studio-section-label">Your projects</p>
              {projectsLoading && <p className="project-menu__hint">Loading…</p>}
              {!projectsLoading && projects.length === 0 && (
                <p className="project-menu__hint">No saved projects yet.</p>
              )}
              {!projectsLoading && projects.length > 0 && (
                <ul className="project-menu__list studio-sidebar-scroll">
                  {projects.map((item) => (
                    <li key={item.id} className="project-menu__item">
                      {editingKey === item.id ? (
                        <>
                          {renderEditControls(true)}
                        </>
                      ) : (
                        <>
                          <Button
                            type="button"
                            variant="ghost"
                            appButton="project-open"
                            className={cn(
                              'project-menu__open',
                              item.id === currentProjectId && 'project-menu__open--active',
                            )}
                            disabled={busy}
                            onClick={() => onOpenProject(item.id)}
                          >
                            <span className="project-menu__open-name">{item.name}</span>
                            <span className="project-menu__open-meta">{formatWhen(item.savedAt)}</span>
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
                            <svg className="icon-xs-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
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
                            className="shrink-0 text-destructive-muted"
                            disabled={busy}
                            title="Delete"
                            onClick={(e) => {
                              e.stopPropagation()
                              onDelete({ id: item.id, name: item.name })
                            }}
                          >
                            <svg className="icon-xs-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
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
