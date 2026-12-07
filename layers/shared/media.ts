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

/** True when the layer image comes from a pasted/remote URL (not an upload blob). */
export function isEditableImageUrl(url: string | null | undefined): boolean {
  if (!url) return false
  return (
    url.startsWith('http://')
    || url.startsWith('https://')
    || url.startsWith('data:')
    || (url.startsWith('/') && !url.startsWith('//'))
  )
}

/**
 * Normalize a pasted image URL. Returns null when empty/invalid.
 * Bare domains get an https:// prefix.
 */
export function normalizeExternalImageUrl(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null

  if (
    trimmed.startsWith('data:')
    || trimmed.startsWith('blob:')
    || trimmed.startsWith('asset://')
  ) {
    return trimmed
  }

  // Reject unknown schemes before we invent an https:// prefix.
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return null
  }

  let candidate = trimmed
  if (!/^https?:\/\//i.test(candidate) && !candidate.startsWith('/')) {
    candidate = `https://${candidate}`
  }

  try {
    const parsed = new URL(
      candidate,
      candidate.startsWith('/') ? 'https://local.invalid' : undefined,
    )
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
    return candidate.startsWith('/') ? candidate : parsed.href
  } catch {
    return null
  }
}
