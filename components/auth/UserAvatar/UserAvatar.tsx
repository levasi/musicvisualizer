import Image from 'next/image'
import { User } from 'lucide-react'
import type { AuthUser } from '@/types/auth'
import { cn } from '@/lib/utils'
import styles from './UserAvatar.module.scss'

/** Display name for a user: their name, or their email when they have none. */
export function userLabel(user: AuthUser): string {
  return user.name || user.email
}

/** Google profile URLs default to small sizes; request a sharper image. */
function profilePictureUrl(url: string, size = 128): string {
  if (!url.includes('googleusercontent.com')) return url
  if (/=s\d+/.test(url)) return url.replace(/=s\d+(-c)?/, `=s${size}$1`)
  const sep = url.includes('?') ? '&' : '?'
  return `${url}${sep}sz=${size}`
}

/** The user's profile picture, or their initial when they have none. Fills its container. */
export function UserAvatar({ user, className }: { user: AuthUser; className?: string }) {
  if (user.picture) {
    return (
      <Image
        src={profilePictureUrl(user.picture)}
        alt={userLabel(user)}
        width={64}
        height={64}
        referrerPolicy="no-referrer"
        className={cn(styles.avatar, className)}
      />
    )
  }

  const initial = (user.name?.trim() || user.email).charAt(0).toUpperCase()

  return (
    <span className={cn(styles.fallback, className)} aria-hidden="true">
      {initial || <User />}
    </span>
  )
}
