'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import dynamic from 'next/dynamic'
import { useAuth } from '@/lib/providers/auth-provider'

/** Runs right before the browser leaves for OAuth (e.g. stash unsaved work). */
export type BeforeSignInHandler = () => Promise<void> | void

interface AuthUiContextValue {
  open: boolean
  redirect: string
  errorMessage: string | null
  openLogin: (redirect?: string, errorMessage?: string | null) => void
  closeLogin: () => void
  /** Register a hook run before the OAuth redirect; returns an unregister fn. */
  setBeforeSignIn: (handler: BeforeSignInHandler | null) => () => void
  /** Await the registered hook (errors swallowed) — call before redirecting. */
  runBeforeSignIn: () => Promise<void>
}

const AuthUiContext = createContext<AuthUiContextValue | null>(null)

// Loaded on first open so the dialog (and its CSS) stays out of every route's initial bundle.
const LoginDialog = dynamic(
  () => import('@/components/auth/LoginDialog/LoginDialog').then((m) => m.LoginDialog),
  { ssr: false },
)

export function AuthUiProvider({ children }: { children: ReactNode }) {
  const { isLoggedIn, loaded, clearSignInError } = useAuth()
  const [open, setOpen] = useState(false)
  // Stays true after the first open so the dialog can animate closed.
  const [dialogMounted, setDialogMounted] = useState(false)
  const [redirect, setRedirect] = useState('/')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const beforeSignInRef = useRef<BeforeSignInHandler | null>(null)

  const openLogin = useCallback(
    (redirectTo = '/', error: string | null = null) => {
      setRedirect(redirectTo.startsWith('/') ? redirectTo : '/')
      setErrorMessage(typeof error === 'string' ? error : null)
      clearSignInError()
      setDialogMounted(true)
      setOpen(true)
    },
    [clearSignInError],
  )

  const setBeforeSignIn = useCallback((handler: BeforeSignInHandler | null) => {
    beforeSignInRef.current = handler
    return () => {
      if (beforeSignInRef.current === handler) beforeSignInRef.current = null
    }
  }, [])

  const runBeforeSignIn = useCallback(async () => {
    const handler = beforeSignInRef.current
    if (!handler) return
    try {
      await handler()
    } catch (err) {
      console.warn('Could not preserve work before sign-in:', err)
    }
  }, [])

  const closeLogin = useCallback(() => {
    setOpen(false)
    setErrorMessage(null)
    clearSignInError()
  }, [clearSignInError])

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
      setBeforeSignIn,
      runBeforeSignIn,
    }),
    [open, redirect, errorMessage, openLogin, closeLogin, setBeforeSignIn, runBeforeSignIn],
  )

  return (
    <AuthUiContext.Provider value={value}>
      {children}
      {dialogMounted ? <LoginDialog /> : null}
    </AuthUiContext.Provider>
  )
}

export function useAuthUi() {
  const ctx = useContext(AuthUiContext)
  if (!ctx) throw new Error('useAuthUi must be used within AuthUiProvider')
  return ctx
}
