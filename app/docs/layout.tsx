import type { Metadata } from 'next'
import '@/styles/docs.scss'
import { DocsShell } from '@/components/docs/DocsShell'

export const metadata: Metadata = {
  title: {
    default: 'Docs — Music Visualizer',
    template: '%s — Docs',
  },
  description: 'How to use Music Visualizer — editor, layers, audio, export, embed, and API.',
}

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return <DocsShell>{children}</DocsShell>
}
