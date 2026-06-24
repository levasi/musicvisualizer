'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { parseEmbedQuery } from '@/utils/frequencyBands'
import { DEFAULT_TRACK_URL } from '@/utils/defaultTrack'
import { PRESET_LIST, type VisualizerPreset, type VisualizerSettings } from '@/types/visualizer'
import { MusicVisualizer, type MusicVisualizerHandle } from '@/components/visualizer/MusicVisualizer'
import { useEmbedMessaging } from '@/lib/hooks/useEmbedMessaging'
import { useVisualizerAPI } from '@/lib/hooks/useVisualizerAPI'

function searchParamsToQuery(params: URLSearchParams | { forEach: URLSearchParams['forEach'] } | null): Record<string, string> {
  const query: Record<string, string> = {}
  if (!params) return query
  params.forEach((value, key) => {
    query[key] = value
  })
  return query
}

export default function EmbedVisualizerPageContent() {
  const searchParams = useSearchParams()
  const visualizerRef = useRef<MusicVisualizerHandle | null>(null)

  const validPresets = useMemo(() => PRESET_LIST.map((p) => p.id), [])

  const parsed = useMemo(
    () => parseEmbedQuery(searchParamsToQuery(searchParams)),
    [searchParams],
  )

  const [preset, setPreset] = useState<VisualizerPreset>(
    (parsed.preset as VisualizerPreset) || 'neon-pulse',
  )
  const [settings, setSettings] = useState<Partial<VisualizerSettings>>({
    renderMode: 'webgl',
    ...parsed.settings,
  })
  const [audioUrl, setAudioUrl] = useState<string | null>(parsed.audioUrl ?? DEFAULT_TRACK_URL)
  const [autoplay, setAutoplay] = useState(parsed.autoplay ?? false)

  useEffect(() => {
    const p = parseEmbedQuery(searchParamsToQuery(searchParams))
    if (p.preset && validPresets.includes(p.preset as VisualizerPreset)) {
      setPreset(p.preset as VisualizerPreset)
    }
    setSettings((prev) => ({ ...prev, ...p.settings }))
    if (p.audioUrl) setAudioUrl(p.audioUrl)
    if (p.autoplay !== undefined) setAutoplay(p.autoplay)
  }, [searchParams, validPresets])

  const transparent = settings.embedDisplayMode === 'transparent'

  useEffect(() => {
    document.title = 'Visualizer Embed'
    document.body.className = transparent
      ? 'embed-root overflow-hidden'
      : 'embed-root bg-black overflow-hidden'
    return () => {
      document.body.className = ''
    }
  }, [transparent])

  const { postToParent } = useEmbedMessaging({
    onPlay: () => visualizerRef.current?.play(),
    onPause: () => visualizerRef.current?.pause(),
    onRestart: () => visualizerRef.current?.restart(),
    onChangePreset: (p) => {
      if (validPresets.includes(p as VisualizerPreset)) {
        setPreset(p as VisualizerPreset)
        visualizerRef.current?.setPreset(p as VisualizerPreset)
      }
    },
    onUpdateSettings: (s) => {
      setSettings((prev) => ({ ...prev, ...(s as Partial<VisualizerSettings>) }))
      visualizerRef.current?.updateSettings(s as Partial<VisualizerSettings>)
    },
    onLoadAudio: (url) => {
      setAudioUrl(url)
      visualizerRef.current?.loadAudio(url)
    },
    onLoadImage: (url) => visualizerRef.current?.loadImage(url),
    onSetIntensity: (value) => visualizerRef.current?.updateSettings({ intensity: value }),
  })

  useVisualizerAPI(visualizerRef)

  const onPlaying = useCallback(() => {
    postToParent({ type: 'playing' })
  }, [postToParent])

  const onPaused = useCallback(() => {
    postToParent({ type: 'paused' })
  }, [postToParent])

  const onTimeupdate = useCallback(
    (payload: { currentTime: number; duration: number; progress: number }) => {
      postToParent({ type: 'timeupdate', payload })
    },
    [postToParent],
  )

  return (
    <div className={`w-screen h-screen embed-root ${transparent ? 'bg-transparent' : 'bg-black'}`}>
      <MusicVisualizer
        ref={visualizerRef}
        audioUrl={audioUrl}
        preset={preset}
        settings={settings}
        autoplay={autoplay}
        showControls={false}
        embedMode
        onPlaying={onPlaying}
        onPaused={onPaused}
        onTimeupdate={onTimeupdate}
      />
    </div>
  )
}
