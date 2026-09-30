import Link from 'next/link'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function DocsH1({ children }: { children: ReactNode }) {
  return <h1 className="docs-h1">{children}</h1>
}

export function DocsLead({ children }: { children: ReactNode }) {
  return <p className="docs-lead">{children}</p>
}

export function DocsH2({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2 id={id} className="docs-h2">
      {children}
    </h2>
  )
}

export function DocsH3({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h3 id={id} className="docs-h3">
      {children}
    </h3>
  )
}

export function DocsP({ children }: { children: ReactNode }) {
  return <p className="docs-p">{children}</p>
}

export function DocsUl({ children }: { children: ReactNode }) {
  return <ul className="docs-ul">{children}</ul>
}

export function DocsOl({ children }: { children: ReactNode }) {
  return <ol className="docs-ol">{children}</ol>
}

export function DocsLi({ children }: { children: ReactNode }) {
  return <li className="docs-li">{children}</li>
}

export function DocsStrong({ children }: { children: ReactNode }) {
  return <strong className="docs-strong">{children}</strong>
}

export function DocsInlineCode({ children }: { children: ReactNode }) {
  return <code className="docs-code">{children}</code>
}

export function DocsCode({ children }: { children: string }) {
  return (
    <pre className="docs-pre">
      <code>{children}</code>
    </pre>
  )
}

export function DocsCallout({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <aside className="docs-callout">
      {title ? <p className="docs-callout__title">{title}</p> : null}
      {children}
    </aside>
  )
}

export function DocsTable({
  headers,
  rows,
}: {
  headers: ReactNode[]
  rows: ReactNode[][]
}) {
  return (
    <div className="docs-table-wrap">
      <table className="docs-table">
        <thead>
          <tr>
            {headers.map((header, index) => (
              <th key={index}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, cellIndex) => (
                <td key={cellIndex}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function DocsLink({ href, children }: { href: string; children: ReactNode }) {
  const external = href.startsWith('http')
  return (
    <Link
      href={href}
      className="docs-link"
      {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
    >
      {children}
    </Link>
  )
}

export function DocsPager({
  previous,
  next,
}: {
  previous: { href: string; title: string } | null
  next: { href: string; title: string } | null
}) {
  return (
    <nav className="docs-pager" aria-label="Docs pagination">
      {previous ? (
        <Link href={previous.href} className="docs-pager__link">
          <p className="docs-pager__label">Previous</p>
          <p className="docs-pager__title">{previous.title}</p>
        </Link>
      ) : (
        <span />
      )}
      {next ? (
        <Link href={next.href} className="docs-pager__link docs-pager__link--next">
          <p className="docs-pager__label">Next</p>
          <p className="docs-pager__title">{next.title}</p>
        </Link>
      ) : null}
    </nav>
  )
}
