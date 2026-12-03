export type ImageFitMode = 'contain' | 'cover'

export const IMAGE_FIT_LABELS: Record<ImageFitMode, string> = {
  contain: 'Fit inside',
  cover: 'Cover canvas',
}

/** 0 = off; active grain is clamped to 1%–20%. */
export function normalizeFilmGrain(value: number | undefined, fallback: number): number {
  const v = value ?? fallback
  if (v <= 0) return 0
  return Math.min(0.2, Math.max(0.01, v))
}

export function resolveImageFit(
  partial?: Partial<{ fit?: ImageFitMode; fullScreen?: boolean }> | null,
): ImageFitMode {
  if (partial?.fit) return partial.fit
  if (partial && 'fullScreen' in partial && partial.fullScreen) return 'cover'
  return 'contain'
}
