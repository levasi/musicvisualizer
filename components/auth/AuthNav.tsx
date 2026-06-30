'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronDown } from 'lucide-react'
import { useAuth } from '@/lib/providers/auth-provider'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'

export function AuthNav({
  className,
  variant = 'default',
}: {
  className?: string
  variant?: 'default' | 'text-link'
}) {
  const { user, loaded, pending, isLoggedIn, logout } = useAuth()
  const router = useRouter()

  const onLogout = async () => {
    await logout()
    router.push('/login')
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
      <Link
        href="/login"
        className={cn(
          'text-sm text-white/65 hover:text-white transition-colors px-1',
          className,
        )}
      >
        Sign in
      </Link>
    )
  }

  return (
    <Button variant="outline" size="sm" className={className} asChild>
      <Link href="/login">Sign in with Google</Link>
    </Button>
  )
}
