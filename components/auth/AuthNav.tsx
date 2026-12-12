'use client'

import Link from 'next/link'
import { useAuth } from '@/lib/providers/auth-provider'
import { useAuthUi } from '@/lib/providers/auth-ui-provider'
import { useDesignSystem } from '@/lib/providers/design-system-provider'
import { Button } from '@/components/ui/button'
import { Box, FlaskConical, Palette } from 'lucide-react'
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
import { UserAvatar, userLabel } from '@/components/auth/UserAvatar/UserAvatar'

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
    return <span className={cn('auth-nav-skeleton', className)} aria-hidden="true" />
  }

  if (isLoggedIn && user) {
    return (
      <div className="auth-nav" role="status" aria-label="Signed in">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="avatar"
              size="icon-sm"
              appButton="auth-user-menu"
              className={className}
              title={user.email}
              aria-label={`Account menu for ${userLabel(user)}`}
            >
              <UserAvatar user={user} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="auth-nav-menu">
            <DropdownMenuLabel className="auth-nav-menu-label">
              {user.name ? <p className="auth-nav-user-name">{user.name}</p> : null}
              <p
                className={cn(
                  'auth-nav-user-email',
                  user.name && 'auth-nav-user-email-spaced',
                )}
              >
                {user.email}
              </p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {isAdmin ? (
              <DropdownMenuItem
                className="auth-nav-menu-item"
                onClick={() => openDesignSystem()}
              >
                <Palette className="editor-header-icon" aria-hidden />
                Design system
              </DropdownMenuItem>
            ) : null}
            {isAdmin ? (
              <DropdownMenuItem className="auth-nav-menu-item" asChild>
                <Link href="/admin/shaders">
                  <FlaskConical className="editor-header-icon" aria-hidden />
                  Shaders studio
                </Link>
              </DropdownMenuItem>
            ) : null}
            {isAdmin ? (
              <DropdownMenuItem className="auth-nav-menu-item" asChild>
                <Link href="/admin/3d">
                  <Box className="editor-header-icon" aria-hidden />
                  3D Studio
                </Link>
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem
              disabled={pending}
              onClick={onLogout}
              className="auth-nav-menu-item"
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
        className={cn(appBtn('auth-sign-in-link'), 'auth-nav-link', className)}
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
