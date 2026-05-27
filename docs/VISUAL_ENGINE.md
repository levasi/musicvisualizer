# Cinematic Visual Engine

GPU-accelerated music visualizer built on **Three.js**, **GLSL shaders**, and a modular post-processing pipeline.

## Architecture

```
Audio (Web Audio API)
    ↓
useAudioAnalyzer + useAudioReactive
    ↓  kick, bass, mids, treble, transients, beat pulse
VisualEngine (render loop)
    ↓
CinematicPresetScene (shader + particles + rings)
    ↓
EffectComposer
    → RenderPass
    → UnrealBloomPass
    → Trail / Chromatic / Vignette / Grain
    ↓
Canvas (export-ready preserveDrawingBuffer)
```

## Directory layout

| Path | Role |
|------|------|
| `engine/renderer/VisualEngine.ts` | Main orchestrator, rAF loop, resize |
| `engine/renderer/PostProcessingPipeline.ts` | EffectComposer stack |
| `engine/renderer/CameraController.ts` | Orbit, shake, zoom pulses |
| `engine/renderer/PerformanceManager.ts` | Adaptive quality, tab visibility |
| `engine/renderer/TimelineAutomation.ts` | Bar-based preset rotation |
| `engine/shaders/` | GLSL image + post shaders |
| `engine/materials/` | Audio-reactive ShaderMaterial |
| `engine/effects/` | Particles, audio ring, starfield |
| `engine/scenes/` | Preset configs + CinematicPresetScene |
| `composables/useAudioReactive.ts` | Enhanced analysis API |

## Audio analysis flow

1. `AnalyserNode.getByteFrequencyData()` + `getByteTimeDomainData()`
2. `analyzeAudioFrame()` — band energies, RMS, transients
3. `BeatDetector` — kick/onset, BPM estimate, bar phase
4. `smoothReactive()` — envelope smoothing

Utilities: `getBass()`, `getMid()`, `getTreble()`, `getBeatPulse()`, `getSmoothedVolume()`

## Shader pipeline

- **Image pass**: liquid distortion, RGB split, scanlines, glitch, vignette (fragment shader on artwork plane)
- **Post stack**: bloom (bass-kick reactive), chromatic aberration (treble), trails (dreamwave), grain, vignette

## Presets (8 cinematic)

Each preset is a row in `PRESET_CONFIGS` controlling shader uniforms, particle behavior, and post multipliers:

- `neon-pulse`, `liquid-bass`, `dark-energy`, `hologram`, `dreamwave`, `trap-nation`, `cyber-glitch`, `cosmic-space`

Switch at runtime via `engine.setPreset(id)` or `window.visualizerAPI.setPreset()`.

## Embed API

```js
window.visualizerAPI.play()
window.visualizerAPI.pause()
window.visualizerAPI.setPreset('liquid-bass')
window.visualizerAPI.setIntensity(1.5)
window.visualizerAPI.loadImage('/artwork.jpg')
window.visualizerAPI.loadAudio('/track.mp3')
```

## Export (prepared)

- `VisualEngine.captureFrame()` — PNG snapshot
- `engine/export/ExportRecorder.ts` — MediaRecorder WebM stub for future FFmpeg pipeline

## Performance

- Target 60 FPS with adaptive tier (`high` / `medium` / `low`)
- Pauses heavy work when `document.hidden`
- Mobile defaults to `medium` tier
- Particle count scales with quality tier
