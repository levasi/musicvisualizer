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
  label: string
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
    <div className="layer-options-section">
      <p className="layer-field studio-section-label">{label}</p>
      <div className={cn('layer-dropzone', isDragging && 'layer-dropzone--active')}>
        {hasMedia ? (
          <div className="layer-dropzone__preview">{preview}</div>
        ) : (
          <div className="layer-dropzone__empty">
            <p className="layer-dropzone__empty-text">{emptyText}</p>
          </div>
        )}
        <div className="layer-dropzone__actions">
          <Button
            type="button"
            variant={studio ? 'cta' : 'default'}
            appButton={uploadAppButton}
            className="layer-dropzone__btn"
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
              className="layer-dropzone__btn-ghost"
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
