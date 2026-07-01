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
    <div className="min-h-screen bg-background p-8">
      <h1 className="text-2xl font-bold mb-4">iframe Embed Demo</h1>
      <p className="text-muted-foreground text-sm mb-6">Parent page controlling the visualizer via postMessage</p>

      <div className="flex gap-2 mb-4 flex-wrap">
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
          <SelectTrigger className="w-auto">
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
        className="w-full rounded-xl border"
        style={{ height: 480 }}
        title="Music visualizer embed"
      />
    </div>
  )
}
