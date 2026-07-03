'use client'

import type { AspectRatio } from '@/types/visualizer'
import { ASPECT_RATIO_OPTIONS } from '@/utils/aspectRatio'
import { cn } from '@/lib/utils'
import { appBtn } from '@/utils/appButton'

interface EditorCanvasToolsProps {
  value: AspectRatio
  onChange: (aspectRatio: AspectRatio) => void
  isFullscreen?: boolean
  isFullscreenSupported?: boolean
  onToggleFullscreen?: () => void
}

function AspectFrameIcon({ frameW, frameH }: { frameW: number; frameH: number }) {
  const max = 14
  const scale = max / Math.max(frameW, frameH)
  const w = Math.max(4, Math.round(frameW * scale))
  const h = Math.max(4, Math.round(frameH * scale))

  return (
    <span className="inline-flex shrink-0 items-center justify-center size-4" aria-hidden>
      <span className="rounded-[2px] border border-current opacity-90" style={{ width: w, height: h }} />
    </span>
  )
}

function FullscreenIcon({ exit }: { exit: boolean }) {
  if (exit) {
    return (
      <svg className="size-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M9 20H4v-5M4 4v5h5M15 4h5v5M20 20h-5v-5"
        />
      </svg>
    )
  }

  return (
    <svg className="size-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5v-4m0 4h-4m4 0l-5-5"
      />
    </svg>
  )
}

export function EditorCanvasTools({
  value,
  onChange,
  isFullscreen = false,
  isFullscreenSupported = false,
  onToggleFullscreen,
}: EditorCanvasToolsProps) {
  return (
    <div
      className="absolute top-3 left-3 z-30 flex flex-col gap-0.5 p-0.5 rounded-lg border border-border bg-muted/80"
      role="toolbar"
      aria-label="Canvas tools"
    >
      {ASPECT_RATIO_OPTIONS.map((option) => {
        const active = value === option.value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            title={`${option.label} — ${option.description}`}
            aria-label={`${option.label} — ${option.description}`}
            onClick={() => onChange(option.value)}
            className={cn(
              appBtn(`editor-aspect-ratio-${option.value.replace(':', '-')}`),
              'inline-flex items-center justify-center rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors',
              active
                ? 'bg-primary/35 text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground hover:bg-accent',
            )}
          >
            <AspectFrameIcon frameW={option.frameW} frameH={option.frameH} />
          </button>
        )
      })}

      {isFullscreenSupported && onToggleFullscreen ? (
        <>
          <div className="mx-1.5 my-0.5 h-px bg-border" aria-hidden />
          <button
            type="button"
            title={isFullscreen ? 'Exit fullscreen (F)' : 'Fullscreen preview (F)'}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            aria-pressed={isFullscreen}
            onClick={onToggleFullscreen}
            className={cn(
              appBtn(isFullscreen ? 'preview-fullscreen-exit' : 'preview-fullscreen-enter'),
              appBtn('editor-canvas-fullscreen'),
              'inline-flex items-center justify-center rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors',
              isFullscreen
                ? 'bg-primary/35 text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground hover:bg-accent',
            )}
          >
            <FullscreenIcon exit={isFullscreen} />
          </button>
        </>
      ) : null}
    </div>
  )
}
