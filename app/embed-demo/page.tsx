'use client'

import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export default function EmbedDemoPage() {
  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const [preset, setPreset] = useState('bars')

  useEffect(() => {
    document.title = 'Embed Parent Demo'
  }, [])

  function send(type: string, payload?: Record<string, unknown>) {
    iframeRef.current?.contentWindow?.postMessage(
      { source: 'music-visualizer-parent', type, payload },
      '*',
    )
  }

  return (
    <div className="embed-demo">
      <h1 className="embed-demo__title">iframe Embed Demo</h1>
      <p className="embed-demo__subtitle">Parent page controlling the visualizer via postMessage</p>

      <div className="embed-demo__controls">
        <Button type="button" appButton="embed-demo-play" onClick={() => send('play')}>
          Play
        </Button>
        <Button type="button" variant="ghost" appButton="embed-demo-pause" onClick={() => send('pause')}>
          Pause
        </Button>
        <Button type="button" variant="ghost" appButton="embed-demo-apply-preset" onClick={() => send('changePreset', { preset })}>
          Apply preset
        </Button>
        <Select value={preset} onValueChange={setPreset}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="circular">circular</SelectItem>
            <SelectItem value="waveform">waveform</SelectItem>
            <SelectItem value="bars">bars</SelectItem>
            <SelectItem value="particles">particles</SelectItem>
            <SelectItem value="album-pulse">album-pulse</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <iframe
        ref={iframeRef}
        src="/embed/visualizer?preset=bars&bg=%230a0a0f"
        className="embed-demo__iframe"
        title="Music visualizer embed"
      />
    </div>
  )
}
