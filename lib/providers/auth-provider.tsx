'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { AuthUser } from '@/types/auth'

interface AuthContextValue {
  user: AuthUser | null
  loaded: boolean
  pending: boolean
  isLoggedIn: boolean
  fetchUser: () => Promise<void>
  signInWithGoogle: (redirect?: string) => void
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [pending, setPending] = useState(false)

  const fetchUser = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me')
      const data = await res.json()
      setUser(data.user ?? null)
    } catch {
      setUser(null)
    } finally {
      setLoaded(true)
    }
  }, [])

  useEffect(() => {
    fetchUser()
  }, [fetchUser])

  const signInWithGoogle = useCallback((redirect = '/') => {
    setPending(true)
    const params = new URLSearchParams()
    if (redirect) params.set('redirect', redirect)
    const query = params.toString()
    window.location.href = query ? `/api/auth/google?${query}` : '/api/auth/google'
  }, [])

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
      fetchUser,
      signInWithGoogle,
      logout,
    }),
    [user, loaded, pending, fetchUser, signInWithGoogle, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
