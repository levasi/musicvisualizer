# How a new layer is implemented

A layer is a typed entry in `VisualizerSettings.layers`, edited in the Layers panel, normalized on load/save, and drawn by a Pixi renderer owned by `PixiLayerCompositor`. Preview and Remotion export share that same path.

**Canonical home:** `layers/<type>/` — model (defaults + create), settings UI, and renderer live together.

Reference implementations: **Waveform** / **Snow** / **Stereo Trace** (`layers/waveform|snow|stereoTrace/`).

```
layers/<type>/
  model.ts      ← defaults (single source of truth) + create + paramKeys + match
  Settings.tsx  ← editor controls
  Renderer.ts   ← Pixi draw (or re-export a shared helper)
       │
       ▼
layers/registry.ts       ← register definition (audioNeeds, catalog, renderMode)
layers/renderRegistry.ts ← createRenderer factory (custom layers only)
layers/settingsRegistry.tsx ← Settings component map (optional host)
       │
       ▼
AddLayerDialog (from catalog) + LayersPanel + PixiLayerCompositor
```

---

## 1. Create `layers/<type>/`

### `model.ts` (required)

- Type interface extending `BaseLayer` from `@/layers/shared/base`
- `*_LAYER_DEFAULTS` — **only place** factory literals live
- Optional `*_PARAM_RANGES` + clamp helpers (required if the type has numeric sliders)
- `create*Layer(partial?)` — reads defaults; clamps via ranges
- `*_LAYER_PARAM_KEYS` — modulatable transform keys
- `is*AtFactoryDefaults` / `*LayersMatch` / `reset*ToFactory`
- `*_LAYER_LABEL` for `LAYER_TYPE_LABELS`

Defaults **must** sit inside their ranges (Waveform `speed` is the cautionary example).

### `Settings.tsx` / `Renderer.ts`

- Settings: use shared ranges for slider min/max/step; transform block via `LayerParamWithAnimation` for every key in `paramKeys`
- Renderer: dedicated Pixi class **or** reuse (CircularBars → `PixiCircularSpectrum` re-exported from `layers/circularBars/Renderer.ts`)

### Register

In [`layers/registry.ts`](../layers/registry.ts), add the definition to `LAYER_DEFINITIONS` with:

| Field | Purpose |
|-------|---------|
| `audioNeeds` | `'fft' \| 'waveform' \| 'stereo' \| 'reactive'` — live + bake demand |
| `renderMode` | `'sprite'` (shared sprite path) or `'custom'` |
| `catalog` | Add Layer dialog metadata (omit for template-picker types / shape kinds) |

For **custom** renderers, also register a factory in [`layers/renderRegistry.ts`](../layers/renderRegistry.ts) that returns a `LayerRenderer` (see `layers/shared/contracts.ts`). The compositor reconciles/updates via that factory — **no new type branch** for standard custom layers.

Re-export from [`layers/index.ts`](../layers/index.ts) and keep a temporary shim in `@/types/layers` if call sites still import the old path.

---

## 2. Load / save / reset

| File | What to add |
|------|-------------|
| `utils/projectSettings.ts` | `normalizeLayer()` branch that calls `create*Layer` + `normalizeLayerParamModulations`; include the type in `mergeLayerTransformsForSave` when canvas drag applies |
| `utils/layerResetBaseline.ts` | Dispatch via `getLayerDefinition` registry helpers |

List ops: `@/layers` / `@/layers/shared/listOps` (`insertLayerAfter`, `updateLayer`, `duplicateLayer`).

---

## 3. Editor UI

1. **`AddLayerDialog`** — driven by `listAddableLayerCatalog()` (+ shape kind expansion). Wire a select callback for the new type.
2. **`LayersPanel`** — insert via `create*Layer`, mount Settings (package or `getLayerSettingsComponent`), reset via registry `resetToFactory`.
3. Prefer shared UI chrome: `LayerParamWithAnimation`, `LayerColorField`, `LayerMediaDropzone`.

---

## 4. Pixi engine

### Custom layers (`renderMode: 'custom'`)

1. Implement `Renderer.ts` and wrap it as a `LayerRenderer` in `renderRegistry.ts`.
2. Compositor `reconcileCustomLayers` / `updateCustomLayers` pick it up automatically.
3. Structure signature stays `id:type:visible` — param edits must not force reconcile.
4. Selection bounds + drag use `LayerRenderer.getBoundsRect` / `setPointerDownHandler`.

### Sprite layers (`renderMode: 'sprite'`)

Stay on the shared sprite path in `PixiLayerCompositor` (image/video/text/timer/color/shape/specific).

---

## 5. Audio + export

| Need | Live | Bake / Remotion |
|------|------|-----------------|
| FFT | `frequencyData` → compositor | `bakeAudioFrames` / `RemotionPixiCanvas` |
| Time-domain | `waveformData` → compositor | same bake field |
| Stereo L/R | Only when a visible layer declares `audioNeeds: ['stereo', …]` | bake still samples ch0/ch1 when needed |
| Reactive / Essentia | Realtime analysis always; Essentia worker gated by settings + `reactive` need | same bake reactive path |

No separate Remotion renderer when the layer is drawn by the Pixi compositor.

---

## Minimal checklist

1. `layers/<type>/model.ts` — type, **defaults**, create, paramKeys, match/reset
2. `layers/registry.ts` — register definition (`audioNeeds`, `renderMode`, `catalog?`)
3. `layers/<type>/Settings.tsx` + `Renderer.ts` (as needed)
4. Custom only: `layers/renderRegistry.ts` factory
5. `projectSettings` normalize (+ transform merge)
6. `layerResetBaseline` / registry reset
7. Add Layer select callback (catalog picks up the rest)
8. LayersPanel mount Settings + insert/reset
9. Audio path only if not already covered by `audioNeeds`

---

## Key distinction

- **CircularBars** = per-layer `PixiCircularSpectrum` + **FFT** (still a dedicated compositor map; import from `layers/circularBars/Renderer`)
- **Waveform / Snow / Stereo Trace** = `renderRegistry` → unified `customLayers` map
- **Sprite media/text** = shared sprite path

All share transform modulation and the editor offset-Y sign flip in the compositor (`-effectiveOffsetY` for Pixi coordinates).
