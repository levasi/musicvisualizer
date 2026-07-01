import Link from 'next/link'
import { AudioWaveform } from 'lucide-react'

const FOOTER_LINKS = {
  Product: [
    { href: '#templates', label: 'Templates' },
    { href: '/editor', label: 'Editor' },
    { href: '#features', label: 'Features' },
  ],
  Resources: [
    { href: '#how-it-works', label: 'How it works' },
    { href: '#faq', label: 'FAQ' },
    { href: '/embed-demo', label: 'Embed demo' },
  ],
  Account: [
    { href: '/login', label: 'Sign in' },
    { href: '/register', label: 'Register' },
  ],
} as const

export function HomeFooter() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-primary/70">
                <AudioWaveform className="size-4 text-primary-foreground" aria-hidden />
              </span>
              <span className="font-semibold text-foreground">Music Visualizer</span>
            </Link>
            <p className="mt-4 text-sm text-muted-foreground max-w-xs leading-relaxed">
              Create cinematic, audio-reactive visuals. Export videos or embed anywhere.
            </p>
          </div>
          {Object.entries(FOOTER_LINKS).map(([title, links]) => (
            <div key={title}>
              <h3 className="text-sm font-semibold text-foreground mb-4">{title}</h3>
              <ul className="space-y-2.5">
                {links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-12 pt-8 border-t border-border flex flex-col sm:flex-row justify-between gap-4 text-xs text-muted-foreground/80">
          <p>© {new Date().getFullYear()} Music Visualizer. All rights reserved.</p>
          <p>WebGL · layer compositing · frequency-driven motion · video export</p>
        </div>
      </div>
    </footer>
  )
}
