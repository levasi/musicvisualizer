'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { LoginDialog } from '@/components/auth/LoginDialog'
import { useAuth } from '@/lib/providers/auth-provider'

interface AuthUiContextValue {
  open: boolean
  redirect: string
  errorMessage: string | null
  openLogin: (redirect?: string, errorMessage?: string | null) => void
  closeLogin: () => void
}

const AuthUiContext = createContext<AuthUiContextValue | null>(null)

export function AuthUiProvider({ children }: { children: ReactNode }) {
  const { isLoggedIn, loaded } = useAuth()
  const [open, setOpen] = useState(false)
  const [redirect, setRedirect] = useState('/')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const openLogin = useCallback((redirectTo = '/', error: string | null = null) => {
    setRedirect(redirectTo.startsWith('/') ? redirectTo : '/')
    setErrorMessage(typeof error === 'string' ? error : null)
    setOpen(true)
  }, [])

  const closeLogin = useCallback(() => {
    setOpen(false)
    setErrorMessage(null)
  }, [])

  useEffect(() => {
    if (open && loaded && isLoggedIn) {
      closeLogin()
    }
  }, [open, loaded, isLoggedIn, closeLogin])

  const value = useMemo(
    () => ({
      open,
      redirect,
      errorMessage,
      openLogin,
      closeLogin,
    }),
    [open, redirect, errorMessage, openLogin, closeLogin],
  )

  return (
    <AuthUiContext.Provider value={value}>
      {children}
      <LoginDialog />
    </AuthUiContext.Provider>
  )
}

export function useAuthUi() {
  const ctx = useContext(AuthUiContext)
  if (!ctx) throw new Error('useAuthUi must be used within AuthUiProvider')
  return ctx
}
