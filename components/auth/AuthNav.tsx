'use client'

import Link from 'next/link'
import { useAuth } from '@/lib/providers/auth-provider'
import { useAuthUi } from '@/lib/providers/auth-ui-provider'
import { Button } from '@/components/ui/button'
import { ChevronDown } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { appBtn } from '@/utils/appButton'

export function AuthNav({
  className,
  variant = 'default',
  loginRedirect = '/',
}: {
  className?: string
  variant?: 'default' | 'text-link'
  loginRedirect?: string
}) {
  const { user, loaded, pending, isLoggedIn, logout } = useAuth()
  const { openLogin } = useAuthUi()

  const onLogout = async () => {
    await logout()
  }

  const onSignIn = () => {
    openLogin(loginRedirect)
  }

  if (!loaded) {
    return (
      <div
        className={cn(
          'flex items-center gap-2 text-xs text-muted-foreground',
          className,
        )}
        aria-live="polite"
        aria-busy="true"
      >
        <span className="inline-block w-1.5 h-1.5 rounded-full bg-muted-foreground animate-pulse" aria-hidden="true" />
        Checking account…
      </div>
    )
  }

  if (isLoggedIn && user) {
    return (
      <div className="relative shrink-0" role="status" aria-label="Signed in">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              appButton="auth-user-menu"
              className={cn(
                'max-w-[min(100vw-8rem,200px)] gap-1.5 rounded-full px-2.5',
                className,
              )}
              title={user.email}
            >
              <span className="truncate">{user.name || user.email}</span>
              <ChevronDown className="size-3 shrink-0 opacity-60" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-[12rem]">
            <DropdownMenuLabel className="font-normal">
              {user.name ? <p className="text-sm text-foreground truncate">{user.name}</p> : null}
              <p className={cn('text-[11px] text-muted-foreground truncate', user.name ? 'mt-0.5' : '')}>
                {user.email}
              </p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled={pending} onClick={onLogout}>
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    )
  }

  if (variant === 'text-link') {
    return (
      <button
        type="button"
        className={cn(
          appBtn('auth-sign-in-link'),
          'text-sm text-muted-foreground hover:text-foreground transition-colors px-1',
          className,
        )}
        onClick={onSignIn}
      >
        Sign in
      </button>
    )
  }

  return (
    <Button variant="outline" size="sm" appButton="auth-sign-in-google" className={className} onClick={onSignIn}>
      Sign in with Google
    </Button>
  )
}
