import type { AspectRatio } from '@/types/visualizer'

export const ASPECT_RATIO_OPTIONS: {
  value: AspectRatio
  label: string
  description: string
  frameW: number
  frameH: number
}[] = [
  { value: '9:16', label: '9:16', description: 'Portrait', frameW: 9, frameH: 16 },
  { value: '16:9', label: '16:9', description: 'Landscape', frameW: 16, frameH: 9 },
  { value: '1:1', label: '1:1', description: 'Square', frameW: 1, frameH: 1 },
]

export type ListingAspectRatio = Extract<AspectRatio, '9:16' | '16:9'>

export const DEFAULT_LISTING_ASPECT_RATIO: ListingAspectRatio = '9:16'

export const LISTING_ASPECT_RATIO_OPTIONS = ASPECT_RATIO_OPTIONS.filter(
  (option): option is (typeof ASPECT_RATIO_OPTIONS)[number] & { value: ListingAspectRatio } =>
    option.value === '9:16' || option.value === '16:9',
)

/** Template gallery: 1 col mobile → 5 cols on xl desktop */
export const LISTING_TEMPLATE_GRID_CLASS =
  'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'

export function isAspectRatio(value: string): value is AspectRatio {
  return ASPECT_RATIO_OPTIONS.some((option) => option.value === value)
}

export function aspectRatioToCss(ratio: AspectRatio): string {
  switch (ratio) {
    case '9:16':
      return '9 / 16'
    case '1:1':
      return '1 / 1'
    default:
      return '16 / 9'
  }
}

export function aspectRatioToParts(ratio: AspectRatio): { w: number; h: number } {
  switch (ratio) {
    case '9:16':
      return { w: 9, h: 16 }
    case '1:1':
      return { w: 1, h: 1 }
    default:
      return { w: 16, h: 9 }
  }
}
