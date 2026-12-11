'use client'

import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function LayerMediaDropzone({
  label,
  emptyText,
  hasMedia,
  preview,
  isDragging,
  studio,
  uploadLabel,
  replaceLabel,
  removeLabel,
  uploadAppButton,
  removeAppButton,
  onUploadClick,
  onRemoveClick,
}: {
  /** Field label; omit when a titled group (LayerOptionsGroup) already names the dropzone. */
  label?: string
  emptyText: string
  hasMedia: boolean
  preview: ReactNode
  isDragging: boolean
  studio?: boolean
  uploadLabel: string
  replaceLabel: string
  removeLabel: string
  uploadAppButton: string
  removeAppButton: string
  onUploadClick: () => void
  onRemoveClick: () => void
}) {
  return (
    <div className="layer-field">
      {label ? <span className="studio-section-label">{label}</span> : null}
      <div className={cn('layer-dropzone', isDragging && 'layer-dropzone-active')}>
        {hasMedia ? (
          <div className="layer-dropzone-preview">{preview}</div>
        ) : (
          <div className="layer-dropzone-empty">
            <p className="layer-dropzone-empty-text">{emptyText}</p>
          </div>
        )}
        <div className="layer-dropzone-actions">
          <Button
            type="button"
            variant={studio ? 'cta' : 'default'}
            appButton={uploadAppButton}
            className="layer-dropzone-btn"
            onClick={onUploadClick}
          >
            {hasMedia ? replaceLabel : uploadLabel}
          </Button>
          {hasMedia && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              appButton={removeAppButton}
              className="layer-dropzone-btn-ghost"
              onClick={onRemoveClick}
            >
              {removeLabel}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
