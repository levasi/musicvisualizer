import {
  createImageLayer,
  createVideoLayer,
  createTextLayer,
  createTimerLayer,
  createCircularBarsLayer,
  createWaveformLayer,
  createStereoTraceLayer,
  createSnowLayer,
  createDiscoLightsLayer,
  createStarsLayer,
  createSpectrogramLayer,
  createMistLayer,
  createMist3DLayer,
  createLights3DLayer,
  createCassetteLayer,
  createColorLayer,
  createShapeLayer,
  createText3DLayer,
  createShaderLayer,
  createObject3DLayer,
  type ImageLayer,
  type VideoLayer,
  type TextLayer,
  type TextLikeLayer,
  type TimerLayer,
  type CircularBarsLayer,
  type WaveformLayer,
  type StereoTraceLayer,
  type SnowLayer,
  type DiscoLightsLayer,
  type StarsLayer,
  type SpectrogramLayer,
  type MistLayer,
  type Mist3DLayer,
  type Lights3DLayer,
  type CassetteLayer,
  type ColorLayer,
  type ShapeLayer,
  type ShaderLayer,
  type Text3DLayer,
  type Object3DLayer,
  type VisualizerLayer,
} from '~/types/layers'
import { normalizeSpecificLayer } from '~/types/specificLayer'
import type { SpectrumFrequencyBand } from '~/types/frequencySpectrum'
import {
  DEFAULT_CIRCULAR_SPECTRUM,
  DEFAULT_SETTINGS,
  type CircularSpectrumSettings,
  type VisualizerSettings,
} from '~/types/visualizer'
import { normalizeLayerParamModulations } from '~/layers/shared/layerParamModulation'
import { DEFAULT_LAYER_BLEND_MODE, resolveLayerBlendMode } from '~/layers/shared/blendModes'
import { sanitizeSelectedLayerIds } from '~/layers/shared/layerSelection'
import { migrateText3DLayerToObject3D } from '~/utils/object3dResolve'
import { normalizeAspectLayouts } from '~/utils/aspectLayouts'
import {
  clampSpectrumBandPass,
  DEFAULT_SPECTRUM_BAND_HALF_WIDTH_LOG,
  normalizeSpectrumBand,
  SPECTRUM_MAX_HZ,
  SPECTRUM_MIN_HZ,
} from '~/features/audio/frequencySpectrum'

function normalizeFrequencyBand(
  band: Partial<SpectrumFrequencyBand>,
  index: number,
  legacyHalfWidthLog: number,
): SpectrumFrequencyBand {
  const centerRaw = Number(band.centerHz)
  const centerHz = Number.isFinite(centerRaw)
    ? Math.max(SPECTRUM_MIN_HZ, Math.min(SPECTRUM_MAX_HZ, Math.round(centerRaw)))
    : 440
  const name = typeof band.name === 'string' && band.name.trim()
    ? band.name.trim()
    : `Band ${index + 1}`
  const id = typeof band.id === 'string' && band.id.trim()
    ? band.id.trim()
    : `band-${index}`
  return normalizeSpectrumBand({ ...band, id, name, centerHz }, legacyHalfWidthLog)
}

/** `legacyHalfWidthLog` is the old project-wide band width, used for bands saved before width was per band. */
function normalizeFrequencyBands(bands: unknown, legacyHalfWidthLog: unknown): SpectrumFrequencyBand[] {
  if (!Array.isArray(bands)) return []
  const legacy = Number(legacyHalfWidthLog)
  const fallback = Number.isFinite(legacy) ? legacy : DEFAULT_SPECTRUM_BAND_HALF_WIDTH_LOG
  return bands.map((band, index) =>
    normalizeFrequencyBand(band as Partial<SpectrumFrequencyBand>, index, fallback),
  )
}

function normalizeLayer(layer: VisualizerLayer): VisualizerLayer {
  const normalized = normalizeLayerFields(layer)
  const blendMode = resolveLayerBlendMode(layer.blendMode)
  // Normal is the default: leave it off so saved projects stay unchanged.
  const next: VisualizerLayer = { ...normalized, blendMode }
  if (blendMode === DEFAULT_LAYER_BLEND_MODE) delete next.blendMode
  return next
}

function normalizeLayerFields(layer: VisualizerLayer): VisualizerLayer {
  const paramModulations = normalizeLayerParamModulations(layer.type, layer.paramModulations)

  if (layer.type === 'image') {
    const img = layer as ImageLayer
    return {
      ...createImageLayer(img),
      id: img.id,
      imageUrl: img.imageUrl ?? null,
      paramModulations,
    }
  }
  if (layer.type === 'video') {
    const video = layer as VideoLayer
    return {
      ...createVideoLayer(video),
      id: video.id,
      videoUrl: video.videoUrl ?? null,
      paramModulations,
    }
  }
  if (layer.type === 'text') {
    const text = layer as TextLayer
    return {
      ...createTextLayer(text),
      id: text.id,
      paramModulations,
    }
  }
  if (layer.type === 'timer') {
    const timer = layer as TimerLayer
    return {
      ...createTimerLayer(timer),
      id: timer.id,
      paramModulations,
    }
  }
  if (layer.type === 'circularBars') {
    const bars = layer as CircularBarsLayer
    return {
      ...createCircularBarsLayer(bars),
      id: bars.id,
      paramModulations,
    }
  }
  if (layer.type === 'waveform') {
    const wave = layer as WaveformLayer
    return {
      ...createWaveformLayer(wave),
      id: wave.id,
      paramModulations,
    }
  }
  if (layer.type === 'stereoTrace') {
    const trace = layer as StereoTraceLayer
    return {
      ...createStereoTraceLayer(trace),
      id: trace.id,
      paramModulations,
    }
  }
  if (layer.type === 'snow' || (layer as { type?: string }).type === 'particles') {
    const snow = layer as SnowLayer
    return {
      ...createSnowLayer({
        ...snow,
        // Migrate legacy Particles layers (any climate) into Snow.
        type: 'snow',
        name: snow.name === 'Dust' || snow.name.startsWith('Dust ')
          ? snow.name.replace(/^Dust/, 'Snow')
          : snow.name,
      }),
      id: snow.id,
      paramModulations,
    }
  }
  if (layer.type === 'discoLights') {
    const disco = layer as DiscoLightsLayer
    return {
      ...createDiscoLightsLayer(disco),
      id: disco.id,
      paramModulations,
    }
  }
  if (layer.type === 'mist') {
    const mist = layer as MistLayer
    return {
      ...createMistLayer(mist),
      id: mist.id,
      paramModulations,
    }
  }
  if (layer.type === 'spectrogram') {
    const spectrogram = layer as SpectrogramLayer
    return {
      ...createSpectrogramLayer(spectrogram),
      id: spectrogram.id,
      paramModulations,
    }
  }
  if (layer.type === 'lights3d') {
    const lights3d = layer as Lights3DLayer
    return {
      ...createLights3DLayer(lights3d),
      id: lights3d.id,
      paramModulations,
    }
  }
  if (layer.type === 'mist3d') {
    const mist3d = layer as Mist3DLayer
    return {
      ...createMist3DLayer(mist3d),
      id: mist3d.id,
      paramModulations,
    }
  }
  if (layer.type === 'stars') {
    const stars = layer as StarsLayer
    return {
      ...createStarsLayer(stars),
      id: stars.id,
      paramModulations,
    }
  }
  if (layer.type === 'cassette') {
    const cassette = layer as CassetteLayer
    return {
      ...createCassetteLayer(cassette),
      id: cassette.id,
      paramModulations,
    }
  }
  if (layer.type === 'color') {
    const color = layer as ColorLayer
    return {
      ...createColorLayer(color),
      id: color.id,
      paramModulations,
    }
  }
  if (layer.type === 'shape') {
    const shape = layer as ShapeLayer
    return {
      ...createShapeLayer(shape),
      id: shape.id,
      paramModulations,
    }
  }
  if (layer.type === 'text3d') {
    const text3d = layer as Text3DLayer
    const migrated = migrateText3DLayerToObject3D(createText3DLayer(text3d))
    return {
      ...createObject3DLayer({ ...migrated, templateId: migrated.templateId }),
      id: text3d.id,
      paramModulations,
    }
  }
  if (layer.type === 'object3d') {
    const object3d = layer as Object3DLayer
    return {
      ...createObject3DLayer({ ...object3d, templateId: object3d.templateId }),
      id: object3d.id,
      paramModulations,
    }
  }
  if (layer.type === 'specific') {
    return normalizeSpecificLayer({ ...layer, paramModulations })
  }
  const shader = layer as ShaderLayer
  return {
    ...createShaderLayer(shader),
    id: shader.id,
    paramModulations,
  }
}

/** Ensure every studio parameter and layer field is present before save/load. */
function normalizeCircularSpectrum(
  input: Partial<CircularSpectrumSettings> | undefined,
): CircularSpectrumSettings {
  const merged = { ...DEFAULT_CIRCULAR_SPECTRUM, ...input }
  return {
    enabled: merged.enabled === true,
    zIndex: Number.isFinite(Number(merged.zIndex)) ? Number(merged.zIndex) : DEFAULT_CIRCULAR_SPECTRUM.zIndex,
    innerRadius: clamp01(Number(merged.innerRadius), DEFAULT_CIRCULAR_SPECTRUM.innerRadius),
    maxBarLength: clamp01(Number(merged.maxBarLength), DEFAULT_CIRCULAR_SPECTRUM.maxBarLength),
    barCount: Math.max(8, Math.min(256, Math.round(Number(merged.barCount) || DEFAULT_CIRCULAR_SPECTRUM.barCount))),
    ringCount: Math.max(8, Math.min(120, Math.round(Number(merged.ringCount) || DEFAULT_CIRCULAR_SPECTRUM.ringCount))),
    barWidth: Math.max(1, Math.min(12, Number(merged.barWidth) || DEFAULT_CIRCULAR_SPECTRUM.barWidth)),
    rotationSpeed: Number.isFinite(Number(merged.rotationSpeed))
      ? Number(merged.rotationSpeed)
      : DEFAULT_CIRCULAR_SPECTRUM.rotationSpeed,
    opacity: clamp01(Number(merged.opacity), DEFAULT_CIRCULAR_SPECTRUM.opacity),
    style:
      merged.style === 'neumorphic'
        ? 'neumorphic'
        : merged.style === 'concentric'
          ? 'concentric'
          : 'glow',
    ...clampSpectrumBandPass(
      Number(merged.highPassHz) || SPECTRUM_MIN_HZ,
      Number(merged.lowPassHz) || SPECTRUM_MAX_HZ,
    ),
  }
}

function clamp01(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback
  return Math.max(0, Math.min(1, value))
}


/** Deep-merge nested setting groups so partial patches keep sibling fields. */
/** Upgrade legacy layer types (text3d → object3d) so the UI and engine only see current types. */
export function migrateLegacyLayers(layers: VisualizerLayer[]): VisualizerLayer[] {
  if (!layers.some((layer) => layer.type === 'text3d')) return layers
  return layers.map((layer) => (layer.type === 'text3d' ? normalizeLayer(layer) : layer))
}

export function mergeVisualizerSettingsPatch(
  prev: VisualizerSettings,
  partial: Partial<VisualizerSettings>,
): VisualizerSettings {
  const next: VisualizerSettings = { ...prev, ...partial }

  if (partial.layers !== undefined) {
    next.layers = migrateLegacyLayers(partial.layers)
  }

  if (partial.postFX !== undefined) {
    next.postFX = { ...prev.postFX, ...partial.postFX }
  }
  if (partial.camera !== undefined) {
    next.camera = { ...prev.camera, ...partial.camera }
  }
  if (partial.timeline !== undefined) {
    next.timeline = { ...prev.timeline, ...partial.timeline }
  }
  if (partial.circularSpectrum !== undefined) {
    next.circularSpectrum = normalizeCircularSpectrum({
      ...prev.circularSpectrum,
      ...partial.circularSpectrum,
    })
  }
  // Callers (e.g. switchAspectRatio) pass the full next map — replace, don't deep-merge.
  if (partial.aspectLayouts !== undefined) {
    next.aspectLayouts = partial.aspectLayouts
  }

  return next
}

/** Prefer live canvas transforms when the visualizer snapshot differs from editor state. */
export function mergeLayerTransformsForSave(
  editor: VisualizerSettings,
  snapshot: VisualizerSettings,
): VisualizerSettings {
  const snapMap = new Map((snapshot.layers ?? []).map((layer) => [layer.id, layer]))
  let changed = false

  const layers = (editor.layers ?? []).map((layer) => {
    if (
      layer.type !== 'text'
      && layer.type !== 'timer'
      && layer.type !== 'circularBars'
      && layer.type !== 'waveform'
      && layer.type !== 'stereoTrace'
      && layer.type !== 'snow'
      && layer.type !== 'discoLights'
      && layer.type !== 'stars'
      && layer.type !== 'spectrogram'
      && layer.type !== 'mist'
      && layer.type !== 'mist3d'
      && layer.type !== 'lights3d'
      && layer.type !== 'cassette'
      && layer.type !== 'color'
      && layer.type !== 'shape'
    ) {
      return layer
    }

    const snap = snapMap.get(layer.id)
    if (
      !snap
      || (
        snap.type !== 'text'
        && snap.type !== 'timer'
        && snap.type !== 'circularBars'
        && snap.type !== 'waveform'
        && snap.type !== 'stereoTrace'
        && snap.type !== 'snow'
        && snap.type !== 'discoLights'
        && snap.type !== 'stars'
        && snap.type !== 'spectrogram'
        && snap.type !== 'mist'
        && snap.type !== 'mist3d'
        && snap.type !== 'lights3d'
        && snap.type !== 'cassette'
        && snap.type !== 'color'
        && snap.type !== 'shape'
      )
    ) {
      return layer
    }

    const fromEditor = layer as TextLikeLayer | CircularBarsLayer | WaveformLayer | StereoTraceLayer | SnowLayer | DiscoLightsLayer | MistLayer | Mist3DLayer | Lights3DLayer | StarsLayer | SpectrogramLayer | CassetteLayer | ColorLayer | ShapeLayer
    const fromSnapshot = snap as TextLikeLayer | CircularBarsLayer | WaveformLayer | StereoTraceLayer | SnowLayer | DiscoLightsLayer | MistLayer | Mist3DLayer | Lights3DLayer | StarsLayer | SpectrogramLayer | CassetteLayer | ColorLayer | ShapeLayer
    const offsetX = fromSnapshot.offsetX ?? fromEditor.offsetX
    const offsetY = fromSnapshot.offsetY ?? fromEditor.offsetY
    const scale = fromSnapshot.scale ?? fromEditor.scale
    const scaleX = fromSnapshot.scaleX ?? fromEditor.scaleX
    const scaleY = fromSnapshot.scaleY ?? fromEditor.scaleY

    if (
      offsetX === fromEditor.offsetX
      && offsetY === fromEditor.offsetY
      && scale === fromEditor.scale
      && scaleX === fromEditor.scaleX
      && scaleY === fromEditor.scaleY
    ) {
      return layer
    }

    changed = true
    return { ...layer, offsetX, offsetY, scale, scaleX, scaleY } as typeof layer
  })

  return changed ? { ...editor, layers } : editor
}

export function normalizeVisualizerSettings(
  input: Partial<VisualizerSettings> | VisualizerSettings,
): VisualizerSettings {
  const { spectrumBandHalfWidthLog: legacyHalfWidthLog, ...rest } =
    input as Partial<VisualizerSettings> & { spectrumBandHalfWidthLog?: unknown }
  const merged = {
    ...DEFAULT_SETTINGS,
    ...rest,
    postFX: { ...DEFAULT_SETTINGS.postFX, ...input.postFX },
    camera: { ...DEFAULT_SETTINGS.camera, ...input.camera },
    timeline: { ...DEFAULT_SETTINGS.timeline, ...input.timeline },
  }

  return {
    ...merged,
    layers: (merged.layers ?? []).map(normalizeLayer),
    frequencyBands: normalizeFrequencyBands(merged.frequencyBands, legacyHalfWidthLog),
    circularSpectrum: normalizeCircularSpectrum(merged.circularSpectrum),
    aspectLayouts: normalizeAspectLayouts(
      merged.aspectLayouts,
      (merged.layers ?? []).map((layer) => layer.id),
    ),
    ...sanitizeSelectedLayerIds(
      merged.selectedLayerId,
      merged.selectedLayerIds,
      (merged.layers ?? []).map((layer) => layer.id),
    ),
  }
}
