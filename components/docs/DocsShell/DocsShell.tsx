'use client'

import { useState } from 'react'
import Link from 'next/link'
import { AudioWaveform, Menu, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DocsSidebar } from '@/components/docs/DocsSidebar/DocsSidebar'
import { cn } from '@/lib/utils'
import styles from './DocsShell.module.scss'

export function DocsShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <div className={styles.headerLeft}>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              appButton="docs-nav-toggle"
              className="lg-only-hidden"
              aria-label={open ? 'Close docs navigation' : 'Open docs navigation'}
              onClick={() => setOpen((value) => !value)}
            >
              {open ? <X className="icon-sm" /> : <Menu className="icon-sm" />}
            </Button>
            <Link href="/" className={styles.headerBrand}>
              <span className={styles.headerBrandIcon}>
                <AudioWaveform aria-hidden />
              </span>
              <span className={styles.headerBrandName}>Music Visualizer</span>
            </Link>
            <span className={styles.headerNavSep}>/</span>
            <Link href="/docs" className={styles.headerNavLink}>
              Docs
            </Link>
          </div>
          <Button variant="cta" size="sm" appButton="docs-open-editor" asChild>
            <Link href="/editor">Open editor</Link>
          </Button>
        </div>
      </header>

      {open ? (
        <div className={cn(styles.mobileNav, 'lg-only-hidden')}>
          <button
            type="button"
            className={styles.mobileNavBackdrop}
            aria-label="Close docs navigation"
            onClick={() => setOpen(false)}
          />
          <aside className={styles.mobileNavPanel}>
            <DocsSidebar onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      ) : null}

      <div className={styles.layout}>
        <aside className={styles.sidebar}>
          <DocsSidebar />
        </aside>
        <main className={styles.main}>{children}</main>
      </div>
    </div>
  )
}
