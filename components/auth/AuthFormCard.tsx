'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { Card } from '@/components/ui/card'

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
    <div className="auth-form-page">
      <Card className="auth-form-card">
        <Link href="/" className="auth-form-card-brand">
          Music Visualizer
        </Link>
        <h1 className="auth-form-card-title">{title}</h1>
        {subtitle ? <p className="auth-form-card-subtitle">{subtitle}</p> : null}
        <div className="auth-form-card-body">{children}</div>
      </Card>
    </div>
  )
}
