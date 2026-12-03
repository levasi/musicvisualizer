# Music Visualizer

**Live demo:** [musicvisualizer-one.vercel.app](https://musicvisualizer-one.vercel.app/)

Most browser audio visualizers stop at a few bars bouncing on a canvas. Music Visualizer is a **real-time studio** for composing audio-reactive scenes — upload a track, stack image and text layers, bind motion to frequency bands, and export a synced video — built to show polished React / Next frontend craft for a Senior Frontend Engineer portfolio.

## What it does

- **Studio editor** — upload audio (MP3 / WAV / OGG), stack image and text layers with drag-and-drop ordering, tune per-layer settings, and scrub a full timeline player
- **Audio reactivity** — Web Audio FFT (volume, bass / mids / treble, kick / snare / hi-hat hits), beat / BPM detection, and custom spectrum bands that drive layer opacity, scale, position, and more
- **Visual engine** — Canvas fallbacks plus a Three.js / WebGL pipeline with cinematic presets, post-FX (bloom, chromatic aberration, trails), and 16:9 / 9:16 / 1:1 aspect ratios
- **Export & embed** — record WebM with synced audio; drop in a React component, iframe, or `<music-visualizer>` web component
- **Projects** — guest editing locally, Google sign-in for cloud-saved projects (SQLite), portable `.mvproj.json` snapshots

## Stack

| Layer | Tech |
|-------|------|
| App | Next.js 15, React 19, TypeScript, Tailwind CSS, shadcn/ui |
| Audio | Web Audio API, AnalyserNode, Essentia.js (Web Worker) |
| Visuals | Canvas 2D + Three.js / GLSL, MediaRecorder export |
| Backend | Next.js API routes, SQLite, JWT sessions, Google OAuth |
| Deploy | Vercel |

Deeper engine notes: [`docs/VISUAL_ENGINE.md`](docs/VISUAL_ENGINE.md) · adding a compositor layer: [`docs/ADDING_A_LAYER.md`](docs/ADDING_A_LAYER.md) · stack detail: [`TECHNOLOGIES.md`](TECHNOLOGIES.md).

## Quick start

```bash
git clone https://github.com/levasi/musicvisualizer.git
cd musicvisualizer
npm install
npm run setup:env   # creates .env.local with AUTH_SECRET
npm run dev         # http://localhost:3000
```

Optional Google OAuth in `.env.local`: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, plus redirect URIs for localhost and the production demo in Google Cloud Console.

## Scripts

| Command | Purpose |
|---------|---------|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build & serve |
| `npm run typecheck` | TypeScript check |
| `npm test` | Vitest |

## License

MIT
