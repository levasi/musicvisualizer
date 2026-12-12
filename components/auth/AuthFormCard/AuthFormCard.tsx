'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { Card } from '@/components/ui/card'
import styles from './AuthFormCard.module.scss'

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
    <div className={styles.page}>
      <Card className={styles.card}>
        <Link href="/" className={styles.brand}>
          Music Visualizer
        </Link>
        <h1 className={styles.title}>{title}</h1>
        {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
        <div className={styles.body}>{children}</div>
      </Card>
    </div>
  )
}
