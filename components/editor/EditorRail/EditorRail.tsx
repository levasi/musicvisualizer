import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import styles from './EditorRail.module.scss'

interface EditorRailProps extends HTMLAttributes<HTMLElement> {
  /** `nav` for section navigation, `aside` for tool rails. */
  as?: 'nav' | 'aside'
  /** Which edge of the workspace the rail sits on; sets the divider border. */
  side: 'start' | 'end'
  /** Draw the divider between the rail and the content beside it. Default true. */
  divider?: boolean
  /** Hide the rail on phones. */
  desktopOnly?: boolean
  children: ReactNode
}

/** Narrow vertical strip of `rail` buttons framing the editor workspace. */
export function EditorRail({
  as: Tag = 'nav',
  side,
  divider = true,
  desktopOnly = false,
  className,
  children,
  ...rest
}: EditorRailProps) {
  return (
    <Tag
      className={cn(
        styles.rail,
        side === 'start' ? styles.railStart : styles.railEnd,
        !divider && styles.railNoDivider,
        desktopOnly && styles.railDesktopOnly,
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  )
}
