'use client'

import Link from 'next/link'
import { useAuth } from '@/lib/providers/auth-provider'
import { useAuthUi } from '@/lib/providers/auth-ui-provider'
import { useDesignSystem } from '@/lib/providers/design-system-provider'
import { Button } from '@/components/ui/button'
import { Box, FlaskConical, Palette, User } from 'lucide-react'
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
import { editorLoginRedirect } from '@/utils/editorUrl'
import type { AuthUser } from '@/types/auth'

function userLabel(user: AuthUser): string {
  return user.name || user.email
}

/** Google profile URLs default to small sizes; request a sharper image for the header. */
function profilePictureUrl(url: string, size = 128): string {
  if (!url.includes('googleusercontent.com')) return url
  if (/=s\d+/.test(url)) return url.replace(/=s\d+(-c)?/, `=s${size}$1`)
  const sep = url.includes('?') ? '&' : '?'
  return `${url}${sep}sz=${size}`
}

function UserAvatar({ user, className }: { user: AuthUser; className?: string }) {
  const label = userLabel(user)

  if (user.picture) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={profilePictureUrl(user.picture)}
        alt={label}
        referrerPolicy="no-referrer"
        className={cn('size-8 shrink-0 rounded-full object-cover', className)}
      />
    )
  }

  const initial = (user.name?.trim() || user.email).charAt(0).toUpperCase()

  return (
    <span
      className={cn(
        'inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground',
        className,
      )}
      aria-hidden="true"
    >
      {initial || <User className="size-4" />}
    </span>
  )
}

export function AuthNav({
  className,
  variant = 'default',
  loginRedirect = '/',
}: {
  className?: string
  variant?: 'default' | 'text-link'
  loginRedirect?: string
}) {
  const { user, loaded, pending, isLoggedIn, isAdmin, logout } = useAuth()
  const { openLogin } = useAuthUi()
  const { openDialog: openDesignSystem } = useDesignSystem()

  const onLogout = async () => {
    await logout()
  }

  const onSignIn = () => {
    const redirect =
      typeof window === 'undefined'
        ? loginRedirect
        : editorLoginRedirect(window.location.pathname, window.location.search)
    openLogin(redirect)
  }

  if (!loaded) {
    return (
      <span
        className={cn('inline-block size-8 shrink-0 rounded-full bg-muted animate-pulse', className)}
        aria-hidden="true"
      />
    )
  }

  if (isLoggedIn && user) {
    return (
      <div className="relative shrink-0 flex cursor-pointer" role="status" aria-label="Signed in">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="avatar"
              size="icon-sm"
              appButton="auth-user-menu"
              className={cn('cursor-pointer', className)}
              title={user.email}
              aria-label={`Account menu for ${userLabel(user)}`}
            >
              <UserAvatar user={user} />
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
            {isAdmin ? (
              <DropdownMenuItem
                className="cursor-pointer"
                onClick={() => openDesignSystem()}
              >
                <Palette className="size-4" aria-hidden />
                Design system
              </DropdownMenuItem>
            ) : null}
            {isAdmin ? (
              <DropdownMenuItem className="cursor-pointer" asChild>
                <Link href="/admin/shaders">
                  <FlaskConical className="size-4" aria-hidden />
                  Shaders studio
                </Link>
              </DropdownMenuItem>
            ) : null}
            {isAdmin ? (
              <DropdownMenuItem className="cursor-pointer" asChild>
                <Link href="/admin/3d">
                  <Box className="size-4" aria-hidden />
                  3D Studio
                </Link>
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem
              disabled={pending}
              onClick={onLogout}
              className="cursor-pointer"
            >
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
    <Button variant="surface" size="sm" appButton="auth-sign-in-google" className={className} onClick={onSignIn}>
      Sign in with Google
    </Button>
  )
}
