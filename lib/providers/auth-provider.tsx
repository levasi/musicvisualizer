'use client'

import { usePathname } from 'next/navigation'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { AuthUser } from '@/types/auth'
import { isAppAdmin } from '@/utils/admin'

interface AuthContextValue {
  user: AuthUser | null
  loaded: boolean
  pending: boolean
  isLoggedIn: boolean
  isAdmin: boolean
  googleAuthConfigured: boolean
  fetchUser: () => Promise<void>
  signInWithGoogle: (redirect?: string) => void
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [pending, setPending] = useState(false)
  const [googleAuthConfigured, setGoogleAuthConfigured] = useState(false)

  const fetchUser = useCallback(async () => {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 8000)

    try {
      const res = await fetch('/api/auth/me', {
        cache: 'no-store',
        credentials: 'same-origin',
        signal: controller.signal,
      })
      const data = await res.json()
      setUser(data.user ?? null)
      setGoogleAuthConfigured(Boolean(data.googleAuthConfigured))
    } catch {
      setUser(null)
      setGoogleAuthConfigured(false)
    } finally {
      clearTimeout(timeout)
      setLoaded(true)
    }
  }, [])

  useEffect(() => {
    void fetchUser()
  }, [fetchUser, pathname])

  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) void fetchUser()
    }

    window.addEventListener('pageshow', onPageShow)
    return () => window.removeEventListener('pageshow', onPageShow)
  }, [fetchUser])

  const signInWithGoogle = useCallback((redirect = '/') => {
    if (!googleAuthConfigured) return
    setPending(true)
    const params = new URLSearchParams()
    if (redirect) params.set('redirect', redirect)
    const query = params.toString()
    window.location.href = query ? `/api/auth/google?${query}` : '/api/auth/google'
  }, [googleAuthConfigured])

  const logout = useCallback(async () => {
    setPending(true)
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
      setUser(null)
    } finally {
      setPending(false)
    }
  }, [])

  const value = useMemo(
    () => ({
      user,
      loaded,
      pending,
      isLoggedIn: !!user,
      isAdmin: user ? isAppAdmin(user.email) || Boolean(user.isAdmin) : false,
      googleAuthConfigured,
      fetchUser,
      signInWithGoogle,
      logout,
    }),
    [user, loaded, pending, googleAuthConfigured, fetchUser, signInWithGoogle, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
