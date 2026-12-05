# Visual engine (current)

Studio preview and Remotion export share a **Pixi.js 8** compositor. Layer packages under `layers/<type>/` own model, settings, and draw code.

## Architecture

```
Audio (Web Audio API)
    ↓
useAudioAnalyzer (+ optional stereo L/R) + useAudioReactive (+ gated Essentia)
    ↓
MusicVisualizer → VisualizerPixi → PixiVisualEngine (rAF / headless)
    ↓
PixiLayerCompositor
    → sprite path (image / video / text / timer / color / shape / specific)
    → customLayers via layers/renderRegistry (waveform / snow / stereoTrace)
    → dedicated maps (circularBars / object3d / shader)
    ↓
Canvas (export-ready preserveDrawingBuffer)
```

## Directory layout

| Path | Role |
|------|------|
| `engine/pixi/PixiVisualEngine.ts` | App lifecycle, ticker, resize, audio bus |
| `engine/pixi/PixiLayerCompositor.ts` | Layer stack, selection, modulation |
| `layers/registry.ts` | Type catalog, create/reset, `audioNeeds`, Add Layer catalog |
| `layers/renderRegistry.ts` | `LayerRenderer` factories for custom types |
| `layers/shared/contracts.ts` | `LayerRenderer`, audio-need helpers |
| `layers/<type>/` | Per-type model + Settings + Renderer |
| `engine/export/` | Offline bake + Remotion bridge |
| `remotion/` | Headless Pixi frame composition |

## Contributor guide

See [`ADDING_A_LAYER.md`](./ADDING_A_LAYER.md) for the checklist to add a layer without new compositor type switches (custom path).

## Historical note

Earlier docs described a Three.js `VisualEngine` + EffectComposer cinematic tree. That path is **removed**. Three.js remains only inside Object3D / home marketing scenes, not as the studio compositor.
