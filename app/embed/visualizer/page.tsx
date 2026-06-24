'use client'

import { Suspense } from 'react'
import EmbedVisualizerPageContent from './EmbedVisualizerPageContent'

export default function EmbedVisualizerPage() {
  return (
    <Suspense
      fallback={
        <div className="w-screen h-screen embed-root bg-black flex items-center justify-center text-sm text-gray-500">
          Loading…
        </div>
      }
    >
      <EmbedVisualizerPageContent />
    </Suspense>
  )
}
