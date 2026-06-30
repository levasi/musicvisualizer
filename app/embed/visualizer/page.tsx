'use client'

import { Suspense } from 'react'
import EmbedVisualizerPageContent from './EmbedVisualizerPageContent'

export default function EmbedVisualizerPage() {
  return (
    <Suspense
      fallback={
        <div className="w-screen h-screen embed-root bg-background flex items-center justify-center text-sm text-muted-foreground">
          Loading…
        </div>
      }
    >
      <EmbedVisualizerPageContent />
    </Suspense>
  )
}
