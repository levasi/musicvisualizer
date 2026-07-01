'use client'

import type { AspectRatio } from '@/types/visualizer'
import { ASPECT_RATIO_OPTIONS } from '@/utils/aspectRatio'
import { cn } from '@/lib/utils'
import { appBtn } from '@/utils/appButton'

interface EditorAspectRatioBarProps {
  value: AspectRatio
  onChange: (aspectRatio: AspectRatio) => void
}

function AspectFrameIcon({ frameW, frameH }: { frameW: number; frameH: number }) {
  const max = 14
  const scale = max / Math.max(frameW, frameH)
  const w = Math.max(4, Math.round(frameW * scale))
  const h = Math.max(4, Math.round(frameH * scale))

  return (
    <span
      className="inline-flex shrink-0 items-center justify-center size-4"
      aria-hidden
    >
      <span
        className="rounded-[2px] border border-current opacity-90"
        style={{ width: w, height: h }}
      />
    </span>
  )
}

export function EditorAspectRatioBar({ value, onChange }: EditorAspectRatioBarProps) {
  return (
    <div
      className="shrink-0 flex items-center justify-center gap-2 px-3 py-2 border-b border-border bg-card/95"
      role="toolbar"
      aria-label="Canvas aspect ratio"
    >
      <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg border border-border bg-muted/80">
        {ASPECT_RATIO_OPTIONS.map((option) => {
          const active = value === option.value
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              title={`${option.label} — ${option.description}`}
              onClick={() => onChange(option.value)}
              className={cn(
                appBtn(`editor-aspect-ratio-${option.value.replace(':', '-')}`),
                'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors',
                active
                  ? 'bg-primary/35 text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground hover:bg-accent',
              )}
            >
              <AspectFrameIcon frameW={option.frameW} frameH={option.frameH} />
              <span className="tabular-nums">{option.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
