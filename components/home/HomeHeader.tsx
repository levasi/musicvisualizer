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
    <header className="fixed top-0 inset-x-0 z-50 border-b border-white/[0.08] bg-[#050508]/55 backdrop-blur-xl supports-backdrop-filter:bg-[#050508]/40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-8 min-w-0">
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <span className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-blue-600 shadow-lg shadow-violet-500/25">
              <AudioWaveform className="size-4 text-white" aria-hidden />
            </span>
            <span className="text-sm font-semibold tracking-tight text-white group-hover:text-white/90 transition-colors">
              Music Visualizer
            </span>
          </Link>
          <nav className="hidden lg:flex items-center gap-6" aria-label="Main">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-sm text-white/60 hover:text-white transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <AuthNav className="border-white/15 bg-white/5 text-white/70 hover:bg-white/10 hover:text-white" />
          <Button
            size="sm"
            className="hidden sm:inline-flex bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white border-0 shadow-lg shadow-violet-600/20"
            asChild
          >
            <Link href="/editor">Get Started</Link>
          </Button>
        </div>
      </div>
    </header>
  )
}
