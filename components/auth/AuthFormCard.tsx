'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'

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
    <div className="min-h-dvh flex items-center justify-center px-4 py-12 bg-[#050508]">
      <div className="w-full max-w-md panel p-8 border-white/10">
        <Link
          href="/"
          className="inline-block mb-6 font-display text-lg font-bold tracking-tight bg-gradient-to-r from-[#ff2d95] to-[#4d9fff] bg-clip-text text-transparent"
        >
          Music Visualizer
        </Link>
        <h1 className="text-2xl font-semibold text-white">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-gray-500">{subtitle}</p> : null}
        <div className="mt-6">{children}</div>
      </div>
    </div>
  )
}
