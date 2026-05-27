import type { EmbedInboundMessage, EmbedOutboundMessage } from '~/types/visualizer'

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
  function postToParent(message: EmbedOutboundMessage) {
    if (!import.meta.client || window.parent === window) return
    window.parent.postMessage({ source: 'music-visualizer', ...message }, EMBED_ORIGIN)
  }

  function handleMessage(event: MessageEvent) {
    const data = event.data as EmbedInboundMessage & { source?: string }
    if (!data || data.source !== 'music-visualizer-parent') return

    switch (data.type) {
      case 'play':
        handlers.onPlay?.()
        break
      case 'pause':
        handlers.onPause?.()
        break
      case 'restart':
        handlers.onRestart?.()
        break
      case 'changePreset':
        handlers.onChangePreset?.(data.payload?.preset as string)
        break
      case 'updateSettings':
        handlers.onUpdateSettings?.(data.payload ?? {})
        break
      case 'loadAudio':
        handlers.onLoadAudio?.(data.payload?.url as string)
        break
      case 'loadImage':
        handlers.onLoadImage?.(data.payload?.url as string)
        break
      case 'setIntensity':
        handlers.onSetIntensity?.(data.payload?.value as number)
        break
    }
  }

  onMounted(() => {
    window.addEventListener('message', handleMessage)
    postToParent({ type: 'ready' })
  })

  onUnmounted(() => {
    window.removeEventListener('message', handleMessage)
  })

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
