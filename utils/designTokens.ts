import { toColorInputValue } from '@/utils/colorInput'
import { isFontTokenKey, loadFontsForTokenValues } from '@/utils/designFonts'

export const DESIGN_SYSTEM_ADMIN_EMAIL = 'vasileeduardbogdan@gmail.com'

export const DESIGN_TOKENS_STORAGE_KEY = 'mv-design-tokens'
export const DESIGN_TOKEN_PRESETS_STORAGE_KEY = 'mv-design-token-presets'

export const DESIGN_TOKEN_KEYS = [
  'background',
  'foreground',
  'card',
  'card-foreground',
  'popover',
  'popover-foreground',
  'primary',
  'primary-foreground',
  'secondary',
  'secondary-foreground',
  'muted',
  'muted-foreground',
  'accent',
  'accent-foreground',
  'destructive',
  'border',
  'input',
  'ring',
  'chart-1',
  'chart-2',
  'chart-3',
  'chart-4',
  'chart-5',
  'radius',
  'sidebar',
  'sidebar-foreground',
  'sidebar-primary',
  'sidebar-primary-foreground',
  'sidebar-accent',
  'sidebar-accent-foreground',
  'sidebar-border',
  'sidebar-ring',
  'font-sans',
  'font-mono',
  'font-heading',
] as const

export type DesignTokenKey = (typeof DESIGN_TOKEN_KEYS)[number]
export type DesignTokens = Record<DesignTokenKey, string>

export interface DesignTokenPreset {
  id: string
  name: string
  description?: string
  tokens: DesignTokens
  createdAt: string
  builtin?: boolean
}

export const DESIGN_TOKEN_GROUPS: { label: string; tokens: DesignTokenKey[] }[] = [
  {
    label: 'Base',
    tokens: ['background', 'foreground', 'radius'],
  },
  {
    label: 'Surfaces',
    tokens: ['card', 'card-foreground', 'popover', 'popover-foreground', 'muted', 'muted-foreground'],
  },
  {
    label: 'Brand',
    tokens: ['primary', 'primary-foreground', 'secondary', 'secondary-foreground', 'accent', 'accent-foreground'],
  },
  {
    label: 'Controls',
    tokens: ['destructive', 'border', 'input', 'ring'],
  },
  {
    label: 'Charts',
    tokens: ['chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5'],
  },
  {
    label: 'Typography',
    tokens: ['font-sans', 'font-mono', 'font-heading'],
  },
  {
    label: 'Sidebar',
    tokens: [
      'sidebar',
      'sidebar-foreground',
      'sidebar-primary',
      'sidebar-primary-foreground',
      'sidebar-accent',
      'sidebar-accent-foreground',
      'sidebar-border',
      'sidebar-ring',
    ],
  },
]

/** Matches `.dark` defaults in `app/globals.css`. */
export const DEFAULT_DARK_TOKENS: DesignTokens = {
  background: '#0a0a0c',
  foreground: '#f4f4f5',
  card: '#141418',
  'card-foreground': '#f4f4f5',
  popover: '#1a1a20',
  'popover-foreground': '#f4f4f5',
  primary: '#8dba13',
  'primary-foreground': '#ffffff',
  secondary: '#1f1f26',
  'secondary-foreground': '#f4f4f5',
  muted: '#1a1a20',
  'muted-foreground': '#c4c4cc',
  accent: '#25252d',
  'accent-foreground': '#f4f4f5',
  destructive: 'oklch(0.704 0.191 22.216)',
  border: 'rgba(255, 255, 255, 0.08)',
  input: 'rgba(255, 255, 255, 0.1)',
  ring: '#6ef65c',
  'chart-1': 'oklch(0.87 0 0)',
  'chart-2': 'oklch(0.556 0 0)',
  'chart-3': 'oklch(0.439 0 0)',
  'chart-4': 'oklch(0.371 0 0)',
  'chart-5': 'oklch(0.269 0 0)',
  radius: '0.625rem',
  sidebar: '#141418',
  'sidebar-foreground': '#f4f4f5',
  'sidebar-primary': '#6cb232',
  'sidebar-primary-foreground': '#ffffff',
  'sidebar-accent': '#25252d',
  'sidebar-accent-foreground': '#f4f4f5',
  'sidebar-border': 'rgba(255, 255, 255, 0.08)',
  'sidebar-ring': '#8b5cf6',
  'font-sans': '',
  'font-mono': '',
  'font-heading': '',
}

export function isDesignSystemAdmin(email: string | null | undefined): boolean {
  return email?.toLowerCase() === DESIGN_SYSTEM_ADMIN_EMAIL.toLowerCase()
}

export function supportsColorPicker(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value) || /^#[0-9a-fA-F]{3}$/.test(value)
}

export function colorPickerValue(value: string): string {
  return toColorInputValue(value, '#000000')
}

function tokenVarName(key: DesignTokenKey): string {
  return `--${key}`
}

export function readComputedDesignTokens(): DesignTokens {
  if (typeof window === 'undefined') return { ...DEFAULT_DARK_TOKENS }

  const root = document.documentElement
  const styles = getComputedStyle(root)
  const tokens = { ...DEFAULT_DARK_TOKENS }

  for (const key of DESIGN_TOKEN_KEYS) {
    if (isFontTokenKey(key) && !root.style.getPropertyValue(tokenVarName(key)).trim()) {
      tokens[key] = ''
      continue
    }

    const raw = styles.getPropertyValue(tokenVarName(key)).trim()
    if (raw) tokens[key] = raw
  }

  return tokens
}

export function applyDesignTokens(tokens: DesignTokens): void {
  if (typeof window === 'undefined') return

  const root = document.documentElement
  for (const key of DESIGN_TOKEN_KEYS) {
    const value = tokens[key]
    if (isFontTokenKey(key) && !value.trim()) {
      root.style.removeProperty(tokenVarName(key))
      continue
    }
    root.style.setProperty(tokenVarName(key), value)
  }

  loadFontsForTokenValues({
    'font-sans': tokens['font-sans'],
    'font-mono': tokens['font-mono'],
    'font-heading': tokens['font-heading'],
  })
}

export function clearDesignTokenOverrides(): void {
  if (typeof window === 'undefined') return

  const root = document.documentElement
  for (const key of DESIGN_TOKEN_KEYS) {
    root.style.removeProperty(tokenVarName(key))
  }
}

export function loadSavedDesignTokens(): DesignTokens | null {
  if (typeof window === 'undefined') return null

  try {
    const raw = window.localStorage.getItem(DESIGN_TOKENS_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<DesignTokens>
    return { ...DEFAULT_DARK_TOKENS, ...parsed }
  } catch {
    return null
  }
}

export function saveDesignTokens(tokens: DesignTokens): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(DESIGN_TOKENS_STORAGE_KEY, JSON.stringify(tokens))
}

export function clearSavedDesignTokens(): void {
  if (typeof window === 'undefined') return
  window.localStorage.removeItem(DESIGN_TOKENS_STORAGE_KEY)
}

export function loadDesignTokenPresets(): DesignTokenPreset[] {
  if (typeof window === 'undefined') return []

  try {
    const raw = window.localStorage.getItem(DESIGN_TOKEN_PRESETS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as DesignTokenPreset[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveDesignTokenPresets(presets: DesignTokenPreset[]): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(DESIGN_TOKEN_PRESETS_STORAGE_KEY, JSON.stringify(presets))
}

export function createDesignTokenPreset(name: string, tokens: DesignTokens): DesignTokenPreset {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

  return {
    id: `${slug || 'preset'}-${Date.now()}`,
    name: name.trim(),
    tokens: { ...tokens },
    createdAt: new Date().toISOString(),
  }
}

export function formatTokenLabel(key: DesignTokenKey): string {
  return key.replace(/-/g, ' ')
}
