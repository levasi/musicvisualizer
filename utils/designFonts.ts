export type FontTokenKey = 'font-sans' | 'font-mono' | 'font-heading'

export interface FontOption {
  id: string
  label: string
  /** Empty string keeps the bundled next/font default. */
  family: string
  googleFontsQuery?: string
}

export const FONT_TOKEN_KEYS: FontTokenKey[] = ['font-sans', 'font-mono', 'font-heading']

export const FONT_SANS_OPTIONS: FontOption[] = [
  { id: 'geist', label: 'Geist (default)', family: '' },
  {
    id: 'inter',
    label: 'Inter',
    family: '"Inter", ui-sans-serif, system-ui, sans-serif',
    googleFontsQuery: 'Inter:wght@400;500;600;700',
  },
  {
    id: 'dm-sans',
    label: 'DM Sans',
    family: '"DM Sans", ui-sans-serif, system-ui, sans-serif',
    googleFontsQuery: 'DM+Sans:wght@400;500;600;700',
  },
  {
    id: 'space-grotesk',
    label: 'Space Grotesk',
    family: '"Space Grotesk", ui-sans-serif, system-ui, sans-serif',
    googleFontsQuery: 'Space+Grotesk:wght@400;500;600;700',
  },
  {
    id: 'outfit',
    label: 'Outfit',
    family: '"Outfit", ui-sans-serif, system-ui, sans-serif',
    googleFontsQuery: 'Outfit:wght@400;500;600;700',
  },
  {
    id: 'manrope',
    label: 'Manrope',
    family: '"Manrope", ui-sans-serif, system-ui, sans-serif',
    googleFontsQuery: 'Manrope:wght@400;500;600;700',
  },
]

export const FONT_MONO_OPTIONS: FontOption[] = [
  { id: 'geist-mono', label: 'Geist Mono (default)', family: '' },
  {
    id: 'jetbrains-mono',
    label: 'JetBrains Mono',
    family: '"JetBrains Mono", ui-monospace, monospace',
    googleFontsQuery: 'JetBrains+Mono:wght@400;500;600;700',
  },
  {
    id: 'ibm-plex-mono',
    label: 'IBM Plex Mono',
    family: '"IBM Plex Mono", ui-monospace, monospace',
    googleFontsQuery: 'IBM+Plex+Mono:wght@400;500;600;700',
  },
  {
    id: 'fira-code',
    label: 'Fira Code',
    family: '"Fira Code", ui-monospace, monospace',
    googleFontsQuery: 'Fira+Code:wght@400;500;600;700',
  },
  {
    id: 'roboto-mono',
    label: 'Roboto Mono',
    family: '"Roboto Mono", ui-monospace, monospace',
    googleFontsQuery: 'Roboto+Mono:wght@400;500;600;700',
  },
]

export const FONT_HEADING_OPTIONS: FontOption[] = [
  { id: 'same-as-sans', label: 'Same as sans', family: '' },
  ...FONT_SANS_OPTIONS.filter((option) => option.id !== 'geist'),
]

const loadedGoogleFonts = new Set<string>()

export function ensureGoogleFontLoaded(query: string | undefined): void {
  if (!query || typeof document === 'undefined') return
  if (loadedGoogleFonts.has(query)) return
  loadedGoogleFonts.add(query)

  const id = `mv-gfont-${query.replace(/[^a-z0-9]/gi, '-')}`
  if (document.getElementById(id)) return

  const link = document.createElement('link')
  link.id = id
  link.rel = 'stylesheet'
  link.href = `https://fonts.googleapis.com/css2?family=${query}&display=swap`
  document.head.appendChild(link)
}

export function isFontTokenKey(key: string): key is FontTokenKey {
  return FONT_TOKEN_KEYS.includes(key as FontTokenKey)
}

export function findFontOption(options: FontOption[], family: string): FontOption | undefined {
  const normalized = family.trim()
  if (!normalized) return options.find((option) => !option.family)
  return options.find((option) => option.family === normalized)
}

export function resolveFontSelectValue(options: FontOption[], family: string): string {
  return findFontOption(options, family)?.id ?? 'custom'
}

export function loadFontsForTokenValues(tokens: Partial<Record<FontTokenKey, string>>): void {
  const pairs: [FontTokenKey, FontOption[]][] = [
    ['font-sans', FONT_SANS_OPTIONS],
    ['font-mono', FONT_MONO_OPTIONS],
    ['font-heading', FONT_HEADING_OPTIONS],
  ]

  for (const [key, options] of pairs) {
    const family = tokens[key]
    if (!family) continue
    const match = findFontOption(options, family)
    if (match?.googleFontsQuery) ensureGoogleFontLoaded(match.googleFontsQuery)
  }
}

export function formatFontTokenLabel(key: FontTokenKey): string {
  switch (key) {
    case 'font-sans':
      return 'Sans'
    case 'font-mono':
      return 'Mono'
    case 'font-heading':
      return 'Heading'
  }
}

export function fontOptionsForToken(key: FontTokenKey): FontOption[] {
  switch (key) {
    case 'font-sans':
      return FONT_SANS_OPTIONS
    case 'font-mono':
      return FONT_MONO_OPTIONS
    case 'font-heading':
      return FONT_HEADING_OPTIONS
  }
}
