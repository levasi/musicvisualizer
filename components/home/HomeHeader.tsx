'use client'

import Link from 'next/link'
import { AudioWaveform } from 'lucide-react'
import { AuthNav } from '@/components/auth/AuthNav'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const NAV_LINKS = [
  { href: '#templates', label: 'Templates' },
  { href: '#features', label: 'Features' },
  { href: '#how-it-works', label: 'How it works' },
  { href: '#faq', label: 'FAQ' },
] as const

export function HomeHeader() {
  return (
    <header className="fixed top-0 inset-x-0 z-50 border-b border-border bg-background/55 backdrop-blur-xl supports-backdrop-filter:bg-background/40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-8 min-w-0">
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <span className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-primary/70 shadow-lg shadow-primary/25">
              <AudioWaveform className="size-4 text-primary-foreground" aria-hidden />
            </span>
            <span className="text-sm font-semibold tracking-tight text-foreground group-hover:text-foreground/90 transition-colors">
              Music Visualizer
            </span>
          </Link>
          <nav className="hidden lg:flex items-center gap-6" aria-label="Main">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <AuthNav className="border-border bg-muted/40 text-muted-foreground hover:bg-accent hover:text-foreground" />
          <Button
            size="sm"
            appButton="home-header-get-started"
            className="hidden sm:inline-flex bg-primary hover:bg-primary/90 text-primary-foreground border-0 shadow-lg shadow-primary/20"
            asChild
          >
            <Link href="/editor">Get Started</Link>
          </Button>
        </div>
      </div>
    </header>
  )
}
