import Link from 'next/link'
import { AudioWaveform } from 'lucide-react'
import styles from './HomeFooter.module.scss'

const FOOTER_LINKS = {
  Product: [
    { href: '#templates', label: 'Templates' },
    { href: '/editor', label: 'Editor' },
  ],
  Account: [{ href: '/login', label: 'Sign in' }],
} as const

export function HomeFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.grid}>
          <div className={styles.brand}>
            <Link href="/" className={styles.logo}>
              <span className={styles.logoIcon}>
                <AudioWaveform aria-hidden />
              </span>
              <span className={styles.logoText}>Music Visualizer</span>
            </Link>
            <p className={styles.tagline}>
              Create cinematic, audio-reactive visuals. Export videos or embed anywhere.
            </p>
          </div>
          {Object.entries(FOOTER_LINKS).map(([title, links]) => (
            <div key={title}>
              <h3 className={styles.sectionTitle}>{title}</h3>
              <ul className={styles.links}>
                {links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className={styles.link}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className={styles.bottom}>
          <p>© {new Date().getFullYear()} Music Visualizer. All rights reserved.</p>
          <p>WebGL · layer compositing · frequency-driven motion · video export</p>
        </div>
      </div>
    </footer>
  )
}
