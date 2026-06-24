'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '@/lib/providers/auth-provider'

export function AuthNav() {
  const { user, loaded, pending, isLoggedIn, logout } = useAuth()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)

  const closeMenu = () => setOpen(false)
  const toggleMenu = () => setOpen((value) => !value)

  const onLogout = async () => {
    closeMenu()
    await logout()
    router.push('/login')
  }

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const el = menuRef.current
      if (!el || el.contains(e.target as Node)) return
      closeMenu()
    }
    document.addEventListener('click', onDocClick)
    return () => document.removeEventListener('click', onDocClick)
  }, [])

  if (!loaded) {
    return (
      <div className="flex items-center gap-2 text-xs text-gray-500" aria-live="polite" aria-busy="true">
        <span className="inline-block w-1.5 h-1.5 rounded-full bg-gray-500 animate-pulse" aria-hidden="true" />
        Checking account…
      </div>
    )
  }

  if (isLoggedIn && user) {
    return (
      <div ref={menuRef} className="relative shrink-0" role="status" aria-label="Signed in">
        <button
          type="button"
          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/15 hover:border-emerald-500/55 transition-colors max-w-[min(100vw-8rem,200px)]"
          title={user.email}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={(e) => {
            e.stopPropagation()
            toggleMenu()
          }}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" aria-hidden="true" />
          <span className="truncate">{user.name || user.email}</span>
          <svg
            className={`w-3 h-3 shrink-0 text-emerald-400/80 transition-transform ${open ? 'rotate-180' : ''}`}
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.168l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z"
              clipRule="evenodd"
            />
          </svg>
        </button>

        {open ? (
          <div
            className="absolute right-0 top-full mt-2 z-50 min-w-[12rem] rounded-xl border border-white/10 bg-[#0c0c10] shadow-xl overflow-hidden"
            role="menu"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-3 py-2.5 border-b border-white/5">
              {user.name ? <p className="text-sm text-gray-200 truncate">{user.name}</p> : null}
              <p className={`text-[11px] text-gray-500 truncate ${user.name ? 'mt-0.5' : ''}`}>{user.email}</p>
            </div>
            <div className="p-1">
              <button
                type="button"
                role="menuitem"
                className="w-full text-left px-3 py-2 text-sm text-gray-300 rounded-lg hover:bg-white/5 hover:text-white transition-colors disabled:opacity-50"
                disabled={pending}
                onClick={onLogout}
              >
                Sign out
              </button>
            </div>
          </div>
        ) : null}
      </div>
    )
  }

  return (
    <div className="flex items-center gap-2" role="status" aria-label="Not signed in">
      <span className="text-[11px] text-gray-500 hidden sm:inline">Not signed in</span>
      <Link href="/login" className="btn-ghost text-sm">
        Sign in
      </Link>
      <Link href="/register" className="btn-primary text-sm px-4">
        Register
      </Link>
    </div>
  )
}
