'use client'

import { AspectFrameIcon } from '@/components/ui/AspectFrameIcon'
import type { ListingAspectRatio } from '@/utils/aspectRatio'
import { LISTING_ASPECT_RATIO_OPTIONS } from '@/utils/aspectRatio'
import { cn } from '@/lib/utils'
import { appBtn } from '@/utils/appButton'
import styles from './ListingAspectRatioToggle.module.scss'

interface ListingAspectRatioToggleProps {
  value: ListingAspectRatio
  onChange: (value: ListingAspectRatio) => void
  className?: string
}

export function ListingAspectRatioToggle({
  value,
  onChange,
  className,
}: ListingAspectRatioToggleProps) {
  return (
    <div
      className={cn(styles.toggle, className)}
      role="group"
      aria-label="Preview aspect ratio"
    >
      <div className={styles.group}>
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
                styles.button,
                active && styles.buttonActive,
              )}
            >
              <AspectFrameIcon
                frameW={option.frameW}
                frameH={option.frameH}
                wrapClassName={styles.icon}
                frameClassName={styles.frame}
              />
              <span className={styles.label}>{option.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
