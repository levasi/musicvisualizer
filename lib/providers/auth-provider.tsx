'use client'

import { usePathname } from 'next/navigation'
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
import type { AuthUser } from '@/types/auth'
import { isAppAdmin } from '@/utils/admin'
import {
  buildGoogleAuthStartUrl,
  createAuthAttemptId,
  GOOGLE_AUTH_CHANNEL,
  GOOGLE_AUTH_POPUP_NAME,
  googleAuthPopupFeatures,
  isGoogleAuthMessage,
} from '@/lib/auth/google-popup'

export interface SignInWithGoogleOptions {
  /** Runs only if the popup is blocked and the page must leave for Google (e.g. stash work). */
  beforeRedirect?: () => Promise<void> | void
}

interface AuthContextValue {
  user: AuthUser | null
  loaded: boolean
  pending: boolean
  isLoggedIn: boolean
  isAdmin: boolean
  googleAuthConfigured: boolean
  /** Error reported by the last popup sign-in, cleared when a new one starts. */
  signInError: string | null
  clearSignInError: () => void
  fetchUser: () => Promise<void>
  /**
   * Opens Google sign-in in a popup so the page stays put. Call it straight from the click
   * handler (before any await) or the browser may block the popup; if it is blocked, this
   * falls back to a full-page redirect.
   */
  signInWithGoogle: (redirect?: string, options?: SignInWithGoogleOptions) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [pending, setPending] = useState(false)
  const [googleAuthConfigured, setGoogleAuthConfigured] = useState(false)
  const [signInError, setSignInError] = useState<string | null>(null)
  /** Id of the popup sign-in this tab started and has not heard back from. */
  const attemptRef = useRef<string | null>(null)
  const popupRef = useRef<Window | null>(null)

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

  // Results from the sign-in popup. BroadcastChannel is the main path because Google's
  // COOP header can cut `window.opener`; postMessage covers browsers without it.
  useEffect(() => {
    const handleResult = (data: unknown) => {
      if (!isGoogleAuthMessage(data)) return
      // Ignore other tabs' sign-ins and superseded attempts from this tab.
      if (!attemptRef.current || data.attempt !== attemptRef.current) return
      attemptRef.current = null
      popupRef.current = null
      setPending(false)
      if (data.ok) {
        setSignInError(null)
        void fetchUser()
      } else {
        setSignInError(data.error)
      }
    }

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return
      handleResult(event.data)
    }
    window.addEventListener('message', onMessage)

    let channel: BroadcastChannel | null = null
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(GOOGLE_AUTH_CHANNEL)
      channel.onmessage = (event) => handleResult(event.data)
    }

    return () => {
      window.removeEventListener('message', onMessage)
      channel?.close()
    }
  }, [fetchUser])

  // `popup.closed` is unreliable once the popup has been on Google's page, so when the
  // user comes back to this window, re-enable the button. The attempt stays current, so
  // if the popup is still open and finishes later, its result is still applied.
  useEffect(() => {
    let timer: number | undefined
    const onFocus = () => {
      if (!attemptRef.current) return
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        if (!attemptRef.current) return
        setPending(false)
        void fetchUser()
      }, 1000)
    }
    window.addEventListener('focus', onFocus)
    return () => {
      window.removeEventListener('focus', onFocus)
      window.clearTimeout(timer)
    }
  }, [fetchUser])

  const signInWithGoogle = useCallback(
    async (redirect = '/', options?: SignInWithGoogleOptions) => {
      if (!googleAuthConfigured) return
      setSignInError(null)

      // Popup still reachable: bring it back instead of starting a second OAuth flow,
      // which would replace the state cookie and fail the first one.
      const existing = popupRef.current
      if (attemptRef.current && existing && !existing.closed) {
        setPending(true)
        existing.focus()
        return
      }

      // Must run synchronously inside the click, before any await.
      const attempt = createAuthAttemptId()
      const popup = window.open(
        buildGoogleAuthStartUrl(redirect, attempt),
        GOOGLE_AUTH_POPUP_NAME,
        googleAuthPopupFeatures(),
      )

      if (popup) {
        popupRef.current = popup
        attemptRef.current = attempt
        setPending(true)
        popup.focus()
        return
      }

      // Popup blocked: leave the page for Google like before.
      attemptRef.current = null
      popupRef.current = null
      setPending(true)
      await options?.beforeRedirect?.()
      window.location.href = buildGoogleAuthStartUrl(redirect)
    },
    [googleAuthConfigured],
  )

  const clearSignInError = useCallback(() => setSignInError(null), [])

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
      signInError,
      clearSignInError,
      fetchUser,
      signInWithGoogle,
      logout,
    }),
    [
      user,
      loaded,
      pending,
      googleAuthConfigured,
      signInError,
      clearSignInError,
      fetchUser,
      signInWithGoogle,
      logout,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
