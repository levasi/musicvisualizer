# Music Visualizer

Production-ready music visualizer built with **Nuxt 3**, **Vue 3**, **TypeScript**, **Tailwind CSS**, and the **Web Audio API**. Upload audio, pick from 5 visual presets, customize colors and reactivity, and embed in any web app.

## Quick start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Features

- **Audio**: MP3, WAV, OGG upload (drag & drop), play / pause / restart, timeline scrubber
- **Analysis**: `AnalyserNode` → volume, bass, mids, treble via FFT bin grouping
- **5 presets**: circular spectrum, waveform, bars, particles, album pulse
- **Customization**: colors, background, sensitivity, smoothing, glow, particles, aspect ratio (16:9, 9:16, 1:1)
- **Embed**: Vue component, iframe route, `<music-visualizer>` web component

## Project structure

```
components/visualizer/   # UI + canvas + presets
composables/             # useAudioAnalyzer, useVisualizerSettings, useEmbedMessaging
utils/frequencyBands.ts  # Band extraction + embed query parsing
types/visualizer.ts      # Shared TypeScript types
pages/index.vue          # Full studio UI
pages/embed/visualizer.vue  # Minimal embed (no chrome)
```

## Embedding

### Vue / Nuxt component

```vue
<MusicVisualizer
  :audio-url="audioUrl"
  preset="bars"
  :settings="{ primaryColor: '#8b5cf6', sensitivity: 1.5 }"
  :autoplay="false"
/>
```

### iframe

```html
<iframe
  src="https://your-domain.com/embed/visualizer?preset=bars&bg=%23000000&primary=8b5cf6"
  width="100%"
  height="500"
  allow="autoplay"
></iframe>
```

**Query params**: `preset`, `audio`, `autoplay`, `primary`, `secondary`, `bg`, `sensitivity`, `smoothing`, `glow`, `particles`, `aspect`

### postMessage (parent → iframe)

```js
iframe.contentWindow.postMessage({
  source: 'music-visualizer-parent',
  type: 'play', // pause | restart | changePreset | updateSettings | loadAudio
  payload: { preset: 'particles' },
}, '*')
```

**iframe → parent**: `ready`, `playing`, `paused`, `timeupdate`, `ended`

### Web Component

```html
<music-visualizer preset="circular" audio="/track.mp3" height="500px"></music-visualizer>
```

## Web Audio flow

1. `HTMLAudioElement` plays the uploaded file
2. On first play, `AudioContext` + `createMediaElementSource(audio)` → `AnalyserNode` → destination
3. Each animation frame (while playing): `getByteFrequencyData` / `getByteTimeDomainData`
4. `extractFrequencyBands()` maps bins to bass (20–250 Hz), mids (250–2 kHz), treble (2–16 kHz)
5. Preset renderers draw to `<canvas>` via `requestAnimationFrame`

## Future exports

Types in `types/visualizer.ts` include `ExportCapabilities` placeholders for video export, reels, templates, accounts, and saved presets.

## License

MIT
