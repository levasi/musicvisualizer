import Link from 'next/link'
import { AudioWaveform } from 'lucide-react'

const FOOTER_LINKS = {
  Product: [
    { href: '#templates', label: 'Templates' },
    { href: '/editor', label: 'Editor' },
  ],
  Resources: [
    { href: '/docs', label: 'Docs' },
    { href: '/embed-demo', label: 'Embed demo' },
  ],
  Account: [{ href: '/login', label: 'Sign in' }],
} as const

export function HomeFooter() {
  return (
    <footer className="home-footer">
      <div className="home-footer__inner">
        <div className="home-footer__grid">
          <div className="home-footer__brand">
            <Link href="/" className="home-footer__logo">
              <span className="home-footer__logo-icon">
                <AudioWaveform aria-hidden />
              </span>
              <span className="home-footer__logo-text">Music Visualizer</span>
            </Link>
            <p className="home-footer__tagline">
              Create cinematic, audio-reactive visuals. Export videos or embed anywhere.
            </p>
          </div>
          {Object.entries(FOOTER_LINKS).map(([title, links]) => (
            <div key={title}>
              <h3 className="home-footer__section-title">{title}</h3>
              <ul className="home-footer__links">
                {links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="home-footer__link">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="home-footer__bottom">
          <p>© {new Date().getFullYear()} Music Visualizer. All rights reserved.</p>
          <p>WebGL · layer compositing · frequency-driven motion · video export</p>
        </div>
      </div>
    </footer>
  )
}
