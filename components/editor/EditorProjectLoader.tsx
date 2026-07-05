'use client'

import { Loader2 } from 'lucide-react'

export function EditorProjectLoader() {
  return (
    <div
      className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-background text-foreground"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <Loader2 className="size-8 animate-spin text-primary" aria-hidden />
      <p className="text-sm text-muted-foreground">Loading project…</p>
    </div>
  )
}
