'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export function AuthFormCard({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle?: string
  children: ReactNode
}) {
  return (
    <div className="min-h-dvh flex items-center justify-center px-4 py-12 bg-background">
      <Card className={cn('w-full max-w-md gap-0 p-8')}>
        <Link
          href="/"
          className="inline-block mb-6 text-lg font-bold tracking-tight text-foreground"
        >
          Music Visualizer
        </Link>
        <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p> : null}
        <div className="mt-6">{children}</div>
      </Card>
    </div>
  )
}
