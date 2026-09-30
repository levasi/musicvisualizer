'use client'

import { Loader2 } from 'lucide-react'

export function EditorProjectLoader() {
  return (
    <div
      className="editor-loader"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <Loader2 aria-hidden />
      <p>Loading project…</p>
    </div>
  )
}
