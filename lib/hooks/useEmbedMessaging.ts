'use client'

import { useCallback, useEffect, useRef } from 'react'
import type { EmbedInboundMessage, EmbedOutboundMessage } from '@/types/visualizer'

const EMBED_ORIGIN = '*'

/**
 * postMessage bridge for iframe embedding.
 * Parent → iframe: play, pause, changePreset, updateSettings, loadAudio
 * iframe → parent: ready, playing, paused, timeupdate, ended
 */
export function useEmbedMessaging(handlers: {
  onPlay?: () => void
  onPause?: () => void
  onRestart?: () => void
  onChangePreset?: (preset: string) => void
  onUpdateSettings?: (settings: Record<string, unknown>) => void
  onLoadAudio?: (url: string) => void
  onLoadImage?: (url: string) => void
  onSetIntensity?: (value: number) => void
}) {
  const handlersRef = useRef(handlers)
  handlersRef.current = handlers

  const postToParent = useCallback((message: EmbedOutboundMessage) => {
    if (typeof window === 'undefined' || window.parent === window) return
    window.parent.postMessage({ source: 'music-visualizer', ...message }, EMBED_ORIGIN)
  }, [])

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const data = event.data as EmbedInboundMessage & { source?: string }
      if (!data || data.source !== 'music-visualizer-parent') return
      const h = handlersRef.current

      switch (data.type) {
        case 'play':
          h.onPlay?.()
          break
        case 'pause':
          h.onPause?.()
          break
        case 'restart':
          h.onRestart?.()
          break
        case 'changePreset':
          h.onChangePreset?.(data.payload?.preset as string)
          break
        case 'updateSettings':
          h.onUpdateSettings?.(data.payload ?? {})
          break
        case 'loadAudio':
          h.onLoadAudio?.(data.payload?.url as string)
          break
        case 'loadImage':
          h.onLoadImage?.(data.payload?.url as string)
          break
        case 'setIntensity':
          h.onSetIntensity?.(data.payload?.value as number)
          break
      }
    }

    window.addEventListener('message', handleMessage)
    postToParent({ type: 'ready' })
    return () => window.removeEventListener('message', handleMessage)
  }, [postToParent])

  return { postToParent }
}

/** Helper for parent pages sending commands into the iframe */
export function sendToVisualizerIframe(
  iframe: HTMLIFrameElement,
  message: EmbedInboundMessage,
) {
  iframe.contentWindow?.postMessage(
    { source: 'music-visualizer-parent', ...message },
    '*',
  )
}
