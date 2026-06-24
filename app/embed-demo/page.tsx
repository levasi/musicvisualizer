'use client'

import { useEffect, useRef, useState } from 'react'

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
    <div className="min-h-screen bg-surface p-8">
      <h1 className="font-display text-2xl font-bold mb-4">iframe Embed Demo</h1>
      <p className="text-gray-500 text-sm mb-6">Parent page controlling the visualizer via postMessage</p>

      <div className="flex gap-2 mb-4 flex-wrap">
        <button type="button" className="btn-primary" onClick={() => send('play')}>
          Play
        </button>
        <button type="button" className="btn-ghost" onClick={() => send('pause')}>
          Pause
        </button>
        <button type="button" className="btn-ghost" onClick={() => send('changePreset', { preset })}>
          Apply preset
        </button>
        <select value={preset} onChange={(e) => setPreset(e.target.value)} className="input-field w-auto">
          <option value="circular">circular</option>
          <option value="waveform">waveform</option>
          <option value="bars">bars</option>
          <option value="particles">particles</option>
          <option value="album-pulse">album-pulse</option>
        </select>
      </div>

      <iframe
        ref={iframeRef}
        src="/embed/visualizer?preset=bars&bg=%230a0a0f"
        className="w-full rounded-xl border border-white/10"
        style={{ height: 480 }}
        allow="autoplay"
        title="Music visualizer embed"
      />
    </div>
  )
}
