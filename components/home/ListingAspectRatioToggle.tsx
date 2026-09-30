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
    <span className="listing-aspect-toggle__icon" aria-hidden>
      <span className="listing-aspect-toggle__frame" style={{ width: w, height: h }} />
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
      className={cn('listing-aspect-toggle', className)}
      role="group"
      aria-label="Preview aspect ratio"
    >
      <div className="listing-aspect-toggle__group">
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
                'listing-aspect-toggle__btn',
                active && 'listing-aspect-toggle__btn--active',
              )}
            >
              <AspectFrameIcon frameW={option.frameW} frameH={option.frameH} />
              <span className="listing-aspect-toggle__label">{option.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
