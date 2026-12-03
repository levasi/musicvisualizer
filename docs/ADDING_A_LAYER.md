# How a new layer is implemented

A layer is a typed entry in `VisualizerSettings.layers`, edited in the Layers panel, normalized on load/save, and drawn by a Pixi renderer owned by `PixiLayerCompositor`. Preview and Remotion export share that same path.

**Canonical home:** `layers/<type>/` — model (defaults + create), settings UI, and renderer live together.

Reference implementation: **Waveform** (`layers/waveform/`).

```
layers/<type>/
  model.ts      ← defaults (single source of truth) + create + paramKeys + match
  Settings.tsx  ← editor controls
  Renderer.ts   ← Pixi draw (or reuse a shared engine helper)
       │
       ▼
layers/registry.ts  ← register the definition
       │
       ▼
AddLayerDialog + LayersPanel + PixiLayerCompositor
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
- Renderer: dedicated Pixi class **or** reuse (CircularBars → `PixiCircularSpectrum`)

### Register

In [`layers/registry.ts`](../layers/registry.ts), add the definition to `LAYER_DEFINITIONS`.

Re-export from [`layers/index.ts`](../layers/index.ts) and keep a temporary shim in `@/types/layers` if call sites still import the old path.

---

## 2. Load / save / reset

| File | What to add |
|------|-------------|
| `utils/projectSettings.ts` | `normalizeLayer()` branch that calls `create*Layer` + `normalizeLayerParamModulations`; include the type in `mergeLayerTransformsForSave` when canvas drag applies |
| `utils/layerResetBaseline.ts` | Dispatch to the type’s `isAtFactoryDefaults` / `matchesBaseline` (prefer registry helpers as more types migrate) |

List ops: `@/layers` / `@/layers/shared/listOps` (`insertLayerAfter`, `updateLayer`, `duplicateLayer`).

---

## 3. Editor UI

1. **`AddLayerDialog`** — option + callback (`onSelect*`, `appButton: 'add-layer-*'`).
2. **`LayersPanel`** — insert via `create*Layer`, mount `Settings`, reset via `reset*ToFactory` (do **not** re-list every default field).
3. Prefer shared UI chrome: `LayerParamWithAnimation`, `LayerColorField`, `LayerMediaDropzone`.

---

## 4. Pixi engine

1. Import `Renderer` from `layers/<type>/`.
2. In `PixiLayerCompositor`:
   - `Map<id, Renderer>`
   - Skip in the sprite loop but keep stack index
   - `reconcile*Layers` / `update*Layers`
   - Structure signature `id:type:visible` only — param edits must not force reconcile
   - Selection bounds + drag interactivity
   - Apply `computeLayerModulationDeltas` each frame
   - Pass `transform.zIndex` from `stackIndexForLayer`
3. Forward new audio buffers through `PixiVisualEngine.setAudio` only if needed beyond FFT / waveform.

---

## 5. Audio + export

| Need | Live | Bake / Remotion |
|------|------|-----------------|
| FFT | `frequencyData` → compositor | `bakeAudioFrames` / `RemotionPixiCanvas` |
| Time-domain | `waveformData` → compositor | same bake field |

No separate Remotion renderer when the layer is drawn by the Pixi compositor.

---

## Minimal checklist

1. `layers/<type>/model.ts` — type, **defaults**, create, paramKeys, match/reset
2. `layers/registry.ts` — register definition
3. `layers/<type>/Settings.tsx` + `Renderer.ts` (as needed)
4. `projectSettings` normalize (+ transform merge)
5. `layerResetBaseline` dispatch (or registry)
6. `AddLayerDialog` + `LayersPanel`
7. Compositor reconcile / update / selection
8. Audio path only if not already FFT / waveform

---

## Key distinction

- **CircularBars** = per-layer `PixiCircularSpectrum` + **FFT**
- **Waveform** = `layers/waveform/Renderer` + **time-domain bytes**; numeric sliders / clamps share `WAVEFORM_PARAM_RANGES` in `model.ts`

Both share transform modulation and the editor offset-Y sign flip in the compositor (`-effectiveOffsetY` for Pixi coordinates).
