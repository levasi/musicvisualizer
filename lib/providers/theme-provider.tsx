'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { useAuth } from '@/lib/providers/auth-provider'
import {
  applyAccountTheme,
  clearAccountTheme,
  isEditorPathname,
  loadStoredAccountThemeId,
  storeAccountThemeId,
  type AccountThemeId,
  type ThemeAppearance,
  getAccountTheme,
} from '@/utils/accountThemes'
import { applyDesignTokens, loadSavedDesignTokens } from '@/utils/designTokens'

interface ThemeContextValue {
  theme: AccountThemeId
  appearance: ThemeAppearance
  setTheme: (id: AccountThemeId) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

function restoreSiteTheme() {
  clearAccountTheme()
  const saved = loadSavedDesignTokens()
  if (saved) applyDesignTokens(saved)
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const editorActive = isEditorPathname(pathname)
  const { user, loaded, isLoggedIn } = useAuth()
  const [theme, setThemeState] = useState<AccountThemeId>(() => loadStoredAccountThemeId() ?? 'dark')
  const pushedLocalToAccount = useRef(false)

  useEffect(() => {
    if (editorActive) {
      applyAccountTheme(theme)
      return
    }
    restoreSiteTheme()
  }, [theme, editorActive])

  useEffect(() => {
    if (!loaded) return

    if (user?.theme) {
      setThemeState(user.theme)
      storeAccountThemeId(user.theme)
      return
    }

    if (isLoggedIn && !pushedLocalToAccount.current) {
      pushedLocalToAccount.current = true
      const local = loadStoredAccountThemeId()
      if (local) {
        void fetch('/api/auth/me', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ theme: local }),
        })
      }
    }
  }, [loaded, isLoggedIn, user?.theme])

  const setTheme = useCallback(
    (id: AccountThemeId) => {
      setThemeState(id)
      storeAccountThemeId(id)
      if (editorActive) applyAccountTheme(id)
      if (!isLoggedIn) return
      void fetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ theme: id }),
      })
    },
    [isLoggedIn, editorActive],
  )

  const value = useMemo(
    () => ({
      theme,
      appearance: getAccountTheme(theme).appearance,
      setTheme,
    }),
    [theme, setTheme],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider')
  return ctx
}
