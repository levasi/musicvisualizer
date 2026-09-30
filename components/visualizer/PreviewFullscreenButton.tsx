'use client'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface PreviewFullscreenButtonProps {
  isFullscreen: boolean
  disabled?: boolean
  className?: string
  onToggle: () => void
}

export function PreviewFullscreenButton({
  isFullscreen,
  disabled,
  className,
  onToggle,
}: PreviewFullscreenButtonProps) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      appButton={isFullscreen ? 'preview-fullscreen-exit' : 'preview-fullscreen-enter'}
      className={cn('preview-fullscreen-btn', className)}
      disabled={disabled}
      title={isFullscreen ? 'Exit fullscreen (F)' : 'Fullscreen preview (F)'}
      aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
      onClick={onToggle}
    >
      {!isFullscreen ? (
        <svg className="preview-fullscreen-btn__icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5v-4m0 4h-4m4 0l-5-5"
          />
        </svg>
      ) : (
        <svg className="preview-fullscreen-btn__icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9 20H4v-5M4 4v5h5M15 4h5v5M20 20h-5v-5"
          />
        </svg>
      )}
      <span className="preview-fullscreen-btn__label">{isFullscreen ? 'Exit' : 'Fullscreen'}</span>
    </Button>
  )
}
