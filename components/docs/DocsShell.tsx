'use client'

import { useState } from 'react'
import Link from 'next/link'
import { AudioWaveform, Menu, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DocsSidebar } from '@/components/docs/DocsSidebar'

export function DocsShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              appButton="docs-nav-toggle"
              className="lg:hidden"
              aria-label={open ? 'Close docs navigation' : 'Open docs navigation'}
              onClick={() => setOpen((value) => !value)}
            >
              {open ? <X className="size-4" /> : <Menu className="size-4" />}
            </Button>
            <Link href="/" className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-primary/70">
                <AudioWaveform className="size-4 text-primary-foreground" aria-hidden />
              </span>
              <span className="text-sm font-semibold">Music Visualizer</span>
            </Link>
            <span className="hidden text-muted-foreground sm:inline">/</span>
            <Link href="/docs" className="hidden text-sm text-muted-foreground hover:text-foreground sm:inline">
              Docs
            </Link>
          </div>
          <Button variant="cta" size="sm" appButton="docs-open-editor" asChild>
            <Link href="/editor">Open editor</Link>
          </Button>
        </div>
      </header>

      {open ? (
        <div className="fixed inset-0 z-30 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-background/70"
            aria-label="Close docs navigation"
            onClick={() => setOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-72 overflow-y-auto border-r border-border bg-background p-4 pt-[4.25rem]">
            <DocsSidebar onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      ) : null}

      <div className="mx-auto grid max-w-6xl grid-cols-1 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] overflow-y-auto border-r border-border p-6 lg:block">
          <DocsSidebar />
        </aside>
        <main className="min-w-0 px-4 py-10 sm:px-8 sm:py-12">{children}</main>
      </div>
    </div>
  )
}
