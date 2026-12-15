'use client'

import Link from 'next/link'
import { AudioWaveform } from 'lucide-react'
import { AuthNav } from '@/components/auth/AuthNav'
import { Button } from '@/components/ui/button'
import { DEFAULT_EDITOR_HREF } from '@/features/templates/templates'
import styles from './HomeHeader.module.scss'

const NAV_LINKS = [
  { href: '/#templates', label: 'Templates' },
] as const

export function HomeHeader() {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <div className={styles.brandGroup}>
          <Link href="/" className={styles.logo}>
            <span className={styles.logoIcon}>
              <AudioWaveform aria-hidden />
            </span>
            <span className={styles.logoText}>Music Visualizer</span>
          </Link>
          <nav className={styles.nav} aria-label="Main">
            {NAV_LINKS.map((link) => (
              <Link key={link.href} href={link.href} className={styles.navLink}>
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className={styles.actions}>
          <Button
            variant="cta"
            size="sm"
            appButton="home-header-get-started"
            className={styles.cta}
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
