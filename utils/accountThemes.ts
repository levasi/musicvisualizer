import type { DesignTokens } from '@/utils/designTokens'
import {
  applyDesignTokens,
  clearDesignTokenOverrides,
  DEFAULT_DARK_TOKENS,
} from '@/utils/designTokens'
import { getBuiltinDesignPreset } from '@/features/templates/builtinDesignPresets'

export const ACCOUNT_THEME_STORAGE_KEY = 'musicvisualizer:theme'

export const ACCOUNT_THEME_IDS = ['light', 'dark', 'neon', 'ocean', 'sunset'] as const

export type AccountThemeId = (typeof ACCOUNT_THEME_IDS)[number]
export type ThemeAppearance = 'light' | 'dark'

export interface AccountTheme {
  id: AccountThemeId
  name: string
  description: string
  appearance: ThemeAppearance
  swatch: string
  tokens: DesignTokens
}

/** Warm paper studio — lime wash, ink text, not a flat gray invert of dark. */
export const DEFAULT_LIGHT_TOKENS: DesignTokens = {
  background: '#efe8d4',
  foreground: '#1c2412',
  card: '#fffaf0',
  'card-foreground': '#1c2412',
  popover: '#fffdf6',
  'popover-foreground': '#1c2412',
  primary: '#4f8f0e',
  'primary-foreground': '#f7ffe8',
  secondary: '#e6dcc4',
  'secondary-foreground': '#1c2412',
  muted: '#e8dfc8',
  'muted-foreground': '#5a6148',
  accent: '#d8e8a8',
  'accent-foreground': '#1c2412',
  destructive: 'oklch(0.577 0.245 27.325)',
  border: 'rgba(62, 52, 28, 0.16)',
  input: 'rgba(62, 52, 28, 0.18)',
  ring: '#7ab81f',
  'chart-1': '#4f8f0e',
  'chart-2': '#c45c12',
  'chart-3': '#2f6b8a',
  'chart-4': '#8a6b1f',
  'chart-5': '#7ab81f',
  radius: '0.75rem',
  sidebar: '#f7f1e0',
  'sidebar-foreground': '#1c2412',
  'sidebar-primary': '#4f8f0e',
  'sidebar-primary-foreground': '#f7ffe8',
  'sidebar-accent': '#d8e8a8',
  'sidebar-accent-foreground': '#1c2412',
  'sidebar-border': 'rgba(62, 52, 28, 0.14)',
  'sidebar-ring': '#7ab81f',
  'font-sans': '"Manrope", ui-sans-serif, system-ui, sans-serif',
  'font-mono': '"IBM Plex Mono", ui-monospace, monospace',
  'font-heading': '"Outfit", ui-sans-serif, system-ui, sans-serif',
}

function tokensFromBuiltin(id: string, fallback: DesignTokens): DesignTokens {
  return getBuiltinDesignPreset(id)?.tokens ?? fallback
}

export const ACCOUNT_THEMES: AccountTheme[] = [
  {
    id: 'light',
    name: 'Light',
    description: 'Warm paper studio with a lime wash',
    appearance: 'light',
    swatch: '#7ab81f',
    tokens: DEFAULT_LIGHT_TOKENS,
  },
  {
    id: 'dark',
    name: 'Dark',
    description: 'Default studio lime',
    appearance: 'dark',
    swatch: '#8dba13',
    tokens: DEFAULT_DARK_TOKENS,
  },
  {
    id: 'neon',
    name: 'Neon',
    description: 'Magenta and cyan',
    appearance: 'dark',
    swatch: '#ff2d95',
    tokens: tokensFromBuiltin('builtin-neon-pulse', DEFAULT_DARK_TOKENS),
  },
  {
    id: 'ocean',
    name: 'Ocean',
    description: 'Navy with sky highlights',
    appearance: 'dark',
    swatch: '#0ea5e9',
    tokens: tokensFromBuiltin('builtin-ocean-depth', DEFAULT_DARK_TOKENS),
  },
  {
    id: 'sunset',
    name: 'Sunset',
    description: 'Warm amber and coral',
    appearance: 'dark',
    swatch: '#f97316',
    tokens: tokensFromBuiltin('builtin-sunset-heat', DEFAULT_DARK_TOKENS),
  },
]

const themeById = new Map(ACCOUNT_THEMES.map((theme) => [theme.id, theme]))

export function isAccountThemeId(value: unknown): value is AccountThemeId {
  return typeof value === 'string' && ACCOUNT_THEME_IDS.includes(value as AccountThemeId)
}

export function parseAccountThemeId(value: unknown): AccountThemeId | null {
  return isAccountThemeId(value) ? value : null
}

export function getAccountTheme(id: AccountThemeId | null | undefined): AccountTheme {
  return themeById.get(id ?? 'dark') ?? themeById.get('dark')!
}

export function loadStoredAccountThemeId(): AccountThemeId | null {
  if (typeof window === 'undefined') return null
  try {
    return parseAccountThemeId(window.localStorage.getItem(ACCOUNT_THEME_STORAGE_KEY))
  } catch {
    return null
  }
}

export function storeAccountThemeId(id: AccountThemeId): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(ACCOUNT_THEME_STORAGE_KEY, id)
}

export function isEditorPathname(pathname: string | null | undefined): boolean {
  if (!pathname) return false
  return pathname === '/editor' || pathname.startsWith('/editor/')
}

export function applyAccountTheme(id: AccountThemeId): void {
  if (typeof window === 'undefined') return
  const theme = getAccountTheme(id)
  document.documentElement.classList.toggle('dark', theme.appearance === 'dark')
  applyDesignTokens(theme.tokens)
}

/** Restore the site-wide dark chrome used outside the editor. */
export function clearAccountTheme(): void {
  if (typeof window === 'undefined') return
  document.documentElement.classList.add('dark')
  clearDesignTokenOverrides()
}
