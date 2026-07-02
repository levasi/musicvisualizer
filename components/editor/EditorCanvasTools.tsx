'use client'

import type { AspectRatio } from '@/types/visualizer'
import { ASPECT_RATIO_OPTIONS } from '@/utils/aspectRatio'
import { cn } from '@/lib/utils'
import { appBtn } from '@/utils/appButton'

interface EditorCanvasToolsProps {
  value: AspectRatio
  onChange: (aspectRatio: AspectRatio) => void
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

export function EditorCanvasTools({ value, onChange }: EditorCanvasToolsProps) {
  return (
    <div
      className="absolute top-3 left-3 z-30 flex flex-col gap-0.5 p-0.5 rounded-lg border border-border bg-muted/80"
      role="toolbar"
      aria-label="Canvas aspect ratio"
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
    </div>
  )
}
