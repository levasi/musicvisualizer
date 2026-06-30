'use client'

import type { AspectRatio } from '@/types/visualizer'
import { ASPECT_RATIO_OPTIONS } from '@/utils/aspectRatio'
import { cn } from '@/lib/utils'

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
      className="shrink-0 flex items-center justify-center gap-2 px-3 py-2 border-b border-white/8 bg-[#0c0c10]/95"
      role="toolbar"
      aria-label="Canvas aspect ratio"
    >
      <span className="text-[10px] font-semibold uppercase tracking-wider text-white/35 mr-1 hidden sm:inline">
        Format
      </span>
      <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg border border-white/10 bg-[#141418]/80">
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
                'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors',
                active
                  ? 'bg-violet-600/35 text-violet-100 shadow-sm'
                  : 'text-white/50 hover:text-white/85 hover:bg-white/5',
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
