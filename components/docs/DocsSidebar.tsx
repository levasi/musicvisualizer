'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { DOCS_NAV } from '@/lib/docs/catalog'

export function DocsSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()

  return (
    <nav aria-label="Documentation" className="docs-nav">
      {DOCS_NAV.map((group) => (
        <div key={group.title}>
          <p className="docs-nav__group-title">{group.title}</p>
          <ul className="docs-nav__list">
            {group.items.map((item) => {
              const active = pathname === item.href
              return (
                <li key={item.href} className="docs-nav__item">
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    className={cn(
                      'docs-nav__link',
                      active && 'docs-nav__link--active',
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
