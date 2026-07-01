'use client'

import type { ListingAspectRatio } from '@/utils/aspectRatio'
import { LISTING_ASPECT_RATIO_OPTIONS } from '@/utils/aspectRatio'
import { cn } from '@/lib/utils'
import { appBtn } from '@/utils/appButton'

interface ListingAspectRatioToggleProps {
  value: ListingAspectRatio
  onChange: (value: ListingAspectRatio) => void
  className?: string
}

function AspectFrameIcon({ frameW, frameH }: { frameW: number; frameH: number }) {
  const max = 14
  const scale = max / Math.max(frameW, frameH)
  const w = Math.max(4, Math.round(frameW * scale))
  const h = Math.max(4, Math.round(frameH * scale))

  return (
    <span className="inline-flex shrink-0 items-center justify-center size-4" aria-hidden>
      <span
        className="rounded-[2px] border border-current opacity-90"
        style={{ width: w, height: h }}
      />
    </span>
  )
}

export function ListingAspectRatioToggle({
  value,
  onChange,
  className,
}: ListingAspectRatioToggleProps) {
  return (
    <div
      className={cn('inline-flex items-center gap-2', className)}
      role="group"
      aria-label="Preview aspect ratio"
    >
      <span className="text-xs text-muted-foreground">Preview</span>
      <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg border border-border bg-muted/30">
        {LISTING_ASPECT_RATIO_OPTIONS.map((option) => {
          const active = value === option.value
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              title={`${option.label} — ${option.description}`}
              onClick={() => onChange(option.value)}
              className={cn(
                appBtn(`home-listing-aspect-${option.value.replace(':', '-')}`),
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
