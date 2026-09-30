'use client'

import { Suspense } from 'react'
import EmbedVisualizerPageContent from './EmbedVisualizerPageContent'

export default function EmbedVisualizerPage() {
  return (
    <Suspense
      fallback={
        <div className="embed-visualizer login-page">
          <span className="login-page__loading">Loading…</span>
        </div>
      }
    >
      <EmbedVisualizerPageContent />
    </Suspense>
  )
}
