'use client'

import { useState } from 'react'
import Link from 'next/link'
import { AudioWaveform, Menu, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DocsSidebar } from '@/components/docs/DocsSidebar'

export function DocsShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)

  return (
    <div className="docs-shell">
      <header className="docs-header">
        <div className="docs-header-inner">
          <div className="docs-header-left">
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
            <Link href="/" className="docs-header-brand">
              <span className="docs-header-brand-icon">
                <AudioWaveform aria-hidden />
              </span>
              <span className="docs-header-brand-name">Music Visualizer</span>
            </Link>
            <span className="docs-header-nav-sep">/</span>
            <Link href="/docs" className="docs-header-nav-link">
              Docs
            </Link>
          </div>
          <Button variant="cta" size="sm" appButton="docs-open-editor" asChild>
            <Link href="/editor">Open editor</Link>
          </Button>
        </div>
      </header>

      {open ? (
        <div className="docs-mobile-nav lg-only-hidden">
          <button
            type="button"
            className="docs-mobile-nav-backdrop"
            aria-label="Close docs navigation"
            onClick={() => setOpen(false)}
          />
          <aside className="docs-mobile-nav-panel">
            <DocsSidebar onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      ) : null}

      <div className="docs-layout">
        <aside className="docs-sidebar">
          <DocsSidebar />
        </aside>
        <main className="docs-main">{children}</main>
      </div>
    </div>
  )
}
