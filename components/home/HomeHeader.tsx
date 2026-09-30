'use client'

import Link from 'next/link'
import { AudioWaveform } from 'lucide-react'
import { AuthNav } from '@/components/auth/AuthNav'
import { Button } from '@/components/ui/button'
import { DEFAULT_EDITOR_HREF } from '@/utils/templates'

const NAV_LINKS = [
  { href: '/#templates', label: 'Templates' },
  { href: '/docs', label: 'Docs' },
] as const

export function HomeHeader() {
  return (
    <header className="home-header">
      <div className="home-header__inner">
        <div className="home-header__brand-group">
          <Link href="/" className="home-header__logo">
            <span className="home-header__logo-icon">
              <AudioWaveform aria-hidden />
            </span>
            <span className="home-header__logo-text">Music Visualizer</span>
          </Link>
          <nav className="home-header__nav" aria-label="Main">
            {NAV_LINKS.map((link) => (
              <Link key={link.href} href={link.href} className="home-header__nav-link">
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="home-header__actions">
          <Button
            variant="cta"
            size="sm"
            appButton="home-header-get-started"
            className="home-header__cta"
            asChild
          >
            <Link href={DEFAULT_EDITOR_HREF}>Get Started</Link>
          </Button>
          <AuthNav />
        </div>
      </div>
    </header>
  )
}
