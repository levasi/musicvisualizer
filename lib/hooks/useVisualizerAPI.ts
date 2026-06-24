'use client'

import { useEffect, type RefObject } from 'react'
import type { VisualizerAPI } from '@/types/visualizer'

/** Register MusicVisualizer instance as global embed API */
export function useVisualizerAPI(instance: RefObject<VisualizerAPI | null>) {
  useEffect(() => {
    const api = instance.current
    if (!api) return
    window.visualizerAPI = api
    return () => {
      if (window.visualizerAPI === api) {
        delete window.visualizerAPI
      }
    }
  })
}
