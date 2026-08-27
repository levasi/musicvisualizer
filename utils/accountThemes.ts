import type { DesignTokens } from '@/utils/designTokens'
import {
  applyDesignTokens,
  clearDesignTokenOverrides,
  DEFAULT_DARK_TOKENS,
} from '@/utils/designTokens'
import { getBuiltinDesignPreset } from '@/utils/builtinDesignPresets'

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

/** Light studio with the same lime accent as the default dark UI. */
export const DEFAULT_LIGHT_TOKENS: DesignTokens = {
  background: '#f4f4f5',
  foreground: '#18181b',
  card: '#ffffff',
  'card-foreground': '#18181b',
  popover: '#ffffff',
  'popover-foreground': '#18181b',
  primary: '#5a9610',
  'primary-foreground': '#ffffff',
  secondary: '#ececee',
  'secondary-foreground': '#18181b',
  muted: '#ececee',
  'muted-foreground': '#52525b',
  accent: '#e4e4e7',
  'accent-foreground': '#18181b',
  destructive: 'oklch(0.577 0.245 27.325)',
  border: 'rgba(24, 24, 27, 0.12)',
  input: 'rgba(24, 24, 27, 0.14)',
  ring: '#6cb232',
  'chart-1': '#5a9610',
  'chart-2': '#71717a',
  'chart-3': '#a1a1aa',
  'chart-4': '#3f3f46',
  'chart-5': '#8dba13',
  radius: '0.625rem',
  sidebar: '#fafafa',
  'sidebar-foreground': '#18181b',
  'sidebar-primary': '#5a9610',
  'sidebar-primary-foreground': '#ffffff',
  'sidebar-accent': '#ececee',
  'sidebar-accent-foreground': '#18181b',
  'sidebar-border': 'rgba(24, 24, 27, 0.1)',
  'sidebar-ring': '#6cb232',
  'font-sans': '',
  'font-mono': '',
  'font-heading': '',
}

function tokensFromBuiltin(id: string, fallback: DesignTokens): DesignTokens {
  return getBuiltinDesignPreset(id)?.tokens ?? fallback
}

export const ACCOUNT_THEMES: AccountTheme[] = [
  {
    id: 'light',
    name: 'Light',
    description: 'Bright surfaces with lime accents',
    appearance: 'light',
    swatch: '#5a9610',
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
