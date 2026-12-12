'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { DOCS_NAV } from '@/lib/docs/catalog'
import styles from './DocsSidebar.module.scss'

export function DocsSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()

  return (
    <nav aria-label="Documentation" className={styles.nav}>
      {DOCS_NAV.map((group) => (
        <div key={group.title}>
          <p className={styles.navGroupTitle}>{group.title}</p>
          <ul className={styles.navList}>
            {group.items.map((item) => {
              const active = pathname === item.href
              return (
                <li key={item.href} className={styles.navItem}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    className={cn(
                      styles.navLink,
                      active && styles.navLinkActive,
                    )}
                    aria-current={active ? 'page' : undefined}
                  >
                    {item.title}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}
