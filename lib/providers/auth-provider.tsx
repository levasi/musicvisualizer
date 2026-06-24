'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { AuthLoginBody, AuthRegisterBody, AuthUser } from '@/types/auth'

interface AuthContextValue {
  user: AuthUser | null
  loaded: boolean
  pending: boolean
  isLoggedIn: boolean
  fetchUser: () => Promise<void>
  register: (body: AuthRegisterBody) => Promise<AuthUser>
  login: (body: AuthLoginBody) => Promise<AuthUser>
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

  const register = useCallback(async (body: AuthRegisterBody) => {
    setPending(true)
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) throw new Error((await res.json()).statusMessage ?? 'Registration failed')
      const data = await res.json()
      setUser(data.user)
      return data.user as AuthUser
    } finally {
      setPending(false)
    }
  }, [])

  const login = useCallback(async (body: AuthLoginBody) => {
    setPending(true)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) throw new Error((await res.json()).statusMessage ?? 'Login failed')
      const data = await res.json()
      setUser(data.user)
      return data.user as AuthUser
    } finally {
      setPending(false)
    }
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
      register,
      login,
      logout,
    }),
    [user, loaded, pending, fetchUser, register, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
