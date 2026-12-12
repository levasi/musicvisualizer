import Link from 'next/link'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import styles from './DocsProse.module.scss'

export function DocsH1({ children }: { children: ReactNode }) {
  return <h1 className={styles.h1}>{children}</h1>
}

export function DocsLead({ children }: { children: ReactNode }) {
  return <p className={styles.lead}>{children}</p>
}

export function DocsH2({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2 id={id} className={styles.h2}>
      {children}
    </h2>
  )
}

export function DocsH3({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h3 id={id} className={styles.h3}>
      {children}
    </h3>
  )
}

export function DocsP({ children }: { children: ReactNode }) {
  return <p className={styles.p}>{children}</p>
}

export function DocsUl({ children }: { children: ReactNode }) {
  return <ul className={styles.ul}>{children}</ul>
}

/** Numbered walkthrough list. */
export function DocsSteps({ children }: { children: ReactNode }) {
  return <ol className={styles.steps}>{children}</ol>
}

export function DocsLi({ children }: { children: ReactNode }) {
  return <li className={styles.li}>{children}</li>
}

export function DocsStrong({ children }: { children: ReactNode }) {
  return <strong className={styles.strong}>{children}</strong>
}

export function DocsInlineCode({ children }: { children: ReactNode }) {
  return <code className={styles.code}>{children}</code>
}

export function DocsCode({ children }: { children: string }) {
  return (
    <pre className={styles.pre}>
      <code>{children}</code>
    </pre>
  )
}

export function DocsCallout({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <aside className={styles.callout}>
      {title ? <p className={styles.calloutTitle}>{title}</p> : null}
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
    <div className={styles.tableWrap}>
      <table className={styles.table}>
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
      className={styles.link}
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
    <nav className={styles.pager} aria-label="Docs pagination">
      {previous ? (
        <Link href={previous.href} className={styles.pagerLink}>
          <p className={styles.pagerLabel}>Previous</p>
          <p className={styles.pagerTitle}>{previous.title}</p>
        </Link>
      ) : (
        <span />
      )}
      {next ? (
        <Link href={next.href} className={cn(styles.pagerLink, styles.pagerLinkNext)}>
          <p className={styles.pagerLabel}>Next</p>
          <p className={styles.pagerTitle}>{next.title}</p>
        </Link>
      ) : null}
    </nav>
  )
}
