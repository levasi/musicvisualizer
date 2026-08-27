import Link from 'next/link'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function DocsH1({ children }: { children: ReactNode }) {
  return (
    <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">{children}</h1>
  )
}

export function DocsLead({ children }: { children: ReactNode }) {
  return <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">{children}</p>
}

export function DocsH2({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2
      id={id}
      className="mt-12 scroll-mt-24 border-b border-border pb-2 text-xl font-semibold tracking-tight text-foreground"
    >
      {children}
    </h2>
  )
}

export function DocsH3({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h3 id={id} className="mt-8 scroll-mt-24 text-base font-semibold text-foreground">
      {children}
    </h3>
  )
}

export function DocsP({ children }: { children: ReactNode }) {
  return <p className="mt-4 text-sm leading-7 text-muted-foreground">{children}</p>
}

export function DocsUl({ children }: { children: ReactNode }) {
  return <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-7 text-muted-foreground">{children}</ul>
}

export function DocsOl({ children }: { children: ReactNode }) {
  return (
    <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-7 text-muted-foreground">{children}</ol>
  )
}

export function DocsLi({ children }: { children: ReactNode }) {
  return <li className="pl-1">{children}</li>
}

export function DocsStrong({ children }: { children: ReactNode }) {
  return <strong className="font-medium text-foreground">{children}</strong>
}

export function DocsInlineCode({ children }: { children: ReactNode }) {
  return (
    <code className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-[0.8em] text-foreground">
      {children}
    </code>
  )
}

export function DocsCode({ children }: { children: string }) {
  return (
    <pre className="mt-4 overflow-x-auto rounded-xl border border-border bg-muted/50 p-4 text-[13px] leading-6 text-foreground">
      <code className="font-mono">{children}</code>
    </pre>
  )
}

export function DocsCallout({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <aside className="mt-6 rounded-xl border border-border bg-card px-4 py-3 text-sm leading-6 text-muted-foreground">
      {title ? <p className="mb-1 font-medium text-foreground">{title}</p> : null}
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
    <div className="mt-4 overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[36rem] text-left text-sm">
        <thead className="bg-muted/60 text-foreground">
          <tr>
            {headers.map((header, index) => (
              <th key={index} className="px-3 py-2.5 font-medium">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="border-t border-border">
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className="px-3 py-2.5 align-top text-muted-foreground">
                  {cell}
                </td>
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
      className="font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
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
    <nav className="mt-16 grid gap-3 border-t border-border pt-8 sm:grid-cols-2" aria-label="Docs pagination">
      {previous ? (
        <Link
          href={previous.href}
          className={cn(
            'rounded-xl border border-border bg-card p-4 transition-colors hover:bg-accent',
            !next && 'sm:col-start-1',
          )}
        >
          <p className="text-xs text-muted-foreground">Previous</p>
          <p className="mt-1 text-sm font-medium text-foreground">{previous.title}</p>
        </Link>
      ) : (
        <span />
      )}
      {next ? (
        <Link
          href={next.href}
          className="rounded-xl border border-border bg-card p-4 text-right transition-colors hover:bg-accent"
        >
          <p className="text-xs text-muted-foreground">Next</p>
          <p className="mt-1 text-sm font-medium text-foreground">{next.title}</p>
        </Link>
      ) : null}
    </nav>
  )
}
