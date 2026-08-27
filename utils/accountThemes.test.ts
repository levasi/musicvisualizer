import { describe, expect, it } from 'vitest'
import {
  ACCOUNT_THEME_IDS,
  ACCOUNT_THEMES,
  getAccountTheme,
  isAccountThemeId,
  isEditorPathname,
  parseAccountThemeId,
} from '@/utils/accountThemes'

describe('account themes', () => {
  it('lists five unique themes with matching ids', () => {
    expect(ACCOUNT_THEME_IDS).toEqual(['light', 'dark', 'neon', 'ocean', 'sunset'])
    expect(ACCOUNT_THEMES.map((theme) => theme.id)).toEqual([...ACCOUNT_THEME_IDS])
  })

  it('parses known ids and rejects junk', () => {
    expect(isAccountThemeId('light')).toBe(true)
    expect(parseAccountThemeId('ocean')).toBe('ocean')
    expect(parseAccountThemeId('solar')).toBeNull()
    expect(parseAccountThemeId(3)).toBeNull()
  })

  it('falls back to dark when the id is missing', () => {
    expect(getAccountTheme(null).id).toBe('dark')
    expect(getAccountTheme('neon').appearance).toBe('dark')
    expect(getAccountTheme('light').appearance).toBe('light')
  })
})

describe('isEditorPathname', () => {
  it('matches only editor routes', () => {
    expect(isEditorPathname('/editor')).toBe(true)
    expect(isEditorPathname('/editor/foo')).toBe(true)
    expect(isEditorPathname('/docs')).toBe(false)
    expect(isEditorPathname('/')).toBe(false)
    expect(isEditorPathname(null)).toBe(false)
  })
})
