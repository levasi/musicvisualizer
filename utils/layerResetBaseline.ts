import type {
  CircularBarsLayer,
  ColorLayer,
  ImageLayer,
  TextLayer,
  TimerLayer,
  VisualizerLayer,
} from '@/types/layers'
import {
  CIRCULAR_BARS_LAYER_DEFAULTS,
  COLOR_LAYER_DEFAULTS,
  IMAGE_LAYER_DEFAULTS,
  TEXT_LAYER_DEFAULTS,
  TIMER_LAYER_DEFAULTS,
  imageLayerFit,
} from '@/types/layers'
import {
  layerParamModulationsAtDefaults,
  paramModulationEquals,
  resolveParamModulation,
} from '@/utils/layerParamModulation'

export function buildLayerBaselineMap(
  layers: VisualizerLayer[] | undefined,
): Record<string, VisualizerLayer> | null {
  if (!layers?.length) return null
  return Object.fromEntries(layers.map((layer) => [layer.id, layer]))
}

function paramModulationsMatchBaseline(layer: VisualizerLayer, baseline: VisualizerLayer): boolean {
  const keys = new Set([
    ...Object.keys(layer.paramModulations ?? {}),
    ...Object.keys(baseline.paramModulations ?? {}),
  ] as Array<import('@/types/layerParamModulation').LayerParamKey>)

  for (const key of keys) {
    if (
      !paramModulationEquals(
        resolveParamModulation(layer, key),
        resolveParamModulation(baseline, key),
      )
    ) {
      return false
    }
  }

  const legacy = layer.audioAnimation
  const baselineLegacy = baseline.audioAnimation
  if (legacy || baselineLegacy) {
    const props = ['scale', 'position', 'rotation', 'opacity'] as const
    for (const prop of props) {
      const a = legacy?.[prop] ?? []
      const b = baselineLegacy?.[prop] ?? []
      if (a.length !== b.length || a.some((drive, i) => drive !== b[i])) return false
    }
  }

  return true
}

export function isLayerAtFactoryDefaults(layer: VisualizerLayer): boolean {
  if (layer.type === 'image') {
    const img = layer as ImageLayer
    return (
      layer.visible === IMAGE_LAYER_DEFAULTS.visible
      && layer.opacity === IMAGE_LAYER_DEFAULTS.opacity
      && layer.locked === IMAGE_LAYER_DEFAULTS.locked
      && imageLayerFit(img) === IMAGE_LAYER_DEFAULTS.fit
      && img.scale === IMAGE_LAYER_DEFAULTS.scale
      && img.offsetX === IMAGE_LAYER_DEFAULTS.offsetX
      && img.offsetY === IMAGE_LAYER_DEFAULTS.offsetY
      && img.rotation === IMAGE_LAYER_DEFAULTS.rotation
      && img.flipH === IMAGE_LAYER_DEFAULTS.flipH
      && img.flipV === IMAGE_LAYER_DEFAULTS.flipV
      && img.tint === IMAGE_LAYER_DEFAULTS.tint
      && img.filmGrain === IMAGE_LAYER_DEFAULTS.filmGrain
      && img.glitch === IMAGE_LAYER_DEFAULTS.glitch
      && layerParamModulationsAtDefaults(layer)
    )
  }
  if (layer.type === 'text') {
    const text = layer as TextLayer
    return (
      layer.visible === TEXT_LAYER_DEFAULTS.visible
      && layer.opacity === TEXT_LAYER_DEFAULTS.opacity
      && layer.locked === TEXT_LAYER_DEFAULTS.locked
      && text.text === TEXT_LAYER_DEFAULTS.text
      && text.color === TEXT_LAYER_DEFAULTS.color
      && text.fontSize === TEXT_LAYER_DEFAULTS.fontSize
      && text.fontFamily === TEXT_LAYER_DEFAULTS.fontFamily
      && text.fontWeight === TEXT_LAYER_DEFAULTS.fontWeight
      && text.textAlign === TEXT_LAYER_DEFAULTS.textAlign
      && text.scale === TEXT_LAYER_DEFAULTS.scale
      && text.offsetX === TEXT_LAYER_DEFAULTS.offsetX
      && text.offsetY === TEXT_LAYER_DEFAULTS.offsetY
      && text.rotation === TEXT_LAYER_DEFAULTS.rotation
      && layerParamModulationsAtDefaults(layer)
    )
  }
  if (layer.type === 'timer') {
    const timer = layer as TimerLayer
    return (
      layer.visible === TIMER_LAYER_DEFAULTS.visible
      && layer.opacity === TIMER_LAYER_DEFAULTS.opacity
      && layer.locked === TIMER_LAYER_DEFAULTS.locked
      && timer.placeholder === TIMER_LAYER_DEFAULTS.placeholder
      && timer.color === TIMER_LAYER_DEFAULTS.color
      && timer.fontSize === TIMER_LAYER_DEFAULTS.fontSize
      && timer.fontFamily === TIMER_LAYER_DEFAULTS.fontFamily
      && timer.fontWeight === TIMER_LAYER_DEFAULTS.fontWeight
      && timer.textAlign === TIMER_LAYER_DEFAULTS.textAlign
      && timer.scale === TIMER_LAYER_DEFAULTS.scale
      && timer.offsetX === TIMER_LAYER_DEFAULTS.offsetX
      && timer.offsetY === TIMER_LAYER_DEFAULTS.offsetY
      && timer.rotation === TIMER_LAYER_DEFAULTS.rotation
      && layerParamModulationsAtDefaults(layer)
    )
  }
  if (layer.type === 'circularBars') {
    const bars = layer as CircularBarsLayer
    return (
      layer.visible === CIRCULAR_BARS_LAYER_DEFAULTS.visible
      && layer.opacity === CIRCULAR_BARS_LAYER_DEFAULTS.opacity
      && layer.locked === CIRCULAR_BARS_LAYER_DEFAULTS.locked
      && bars.innerRadius === CIRCULAR_BARS_LAYER_DEFAULTS.innerRadius
      && bars.maxBarLength === CIRCULAR_BARS_LAYER_DEFAULTS.maxBarLength
      && bars.barCount === CIRCULAR_BARS_LAYER_DEFAULTS.barCount
      && bars.ringCount === CIRCULAR_BARS_LAYER_DEFAULTS.ringCount
      && bars.barWidth === CIRCULAR_BARS_LAYER_DEFAULTS.barWidth
      && bars.rotationSpeed === CIRCULAR_BARS_LAYER_DEFAULTS.rotationSpeed
      && bars.style === CIRCULAR_BARS_LAYER_DEFAULTS.style
      && bars.scale === CIRCULAR_BARS_LAYER_DEFAULTS.scale
      && bars.offsetX === CIRCULAR_BARS_LAYER_DEFAULTS.offsetX
      && bars.offsetY === CIRCULAR_BARS_LAYER_DEFAULTS.offsetY
      && bars.rotation === CIRCULAR_BARS_LAYER_DEFAULTS.rotation
      && bars.highPassHz === CIRCULAR_BARS_LAYER_DEFAULTS.highPassHz
      && bars.lowPassHz === CIRCULAR_BARS_LAYER_DEFAULTS.lowPassHz
      && bars.primaryColor === CIRCULAR_BARS_LAYER_DEFAULTS.primaryColor
      && bars.secondaryColor === CIRCULAR_BARS_LAYER_DEFAULTS.secondaryColor
      && layerParamModulationsAtDefaults(layer)
    )
  }
  if (layer.type === 'color') {
    const color = layer as ColorLayer
    return (
      layer.visible === COLOR_LAYER_DEFAULTS.visible
      && layer.opacity === COLOR_LAYER_DEFAULTS.opacity
      && layer.locked === COLOR_LAYER_DEFAULTS.locked
      && color.fillType === COLOR_LAYER_DEFAULTS.fillType
      && color.solidColor === COLOR_LAYER_DEFAULTS.solidColor
      && color.gradientStartColor === COLOR_LAYER_DEFAULTS.gradientStartColor
      && color.gradientEndColor === COLOR_LAYER_DEFAULTS.gradientEndColor
      && color.gradientAngle === COLOR_LAYER_DEFAULTS.gradientAngle
      && color.width === COLOR_LAYER_DEFAULTS.width
      && color.height === COLOR_LAYER_DEFAULTS.height
      && color.borderWidth === COLOR_LAYER_DEFAULTS.borderWidth
      && color.borderColor === COLOR_LAYER_DEFAULTS.borderColor
      && color.borderRadius === COLOR_LAYER_DEFAULTS.borderRadius
      && color.blur === COLOR_LAYER_DEFAULTS.blur
      && color.shadowEnabled === COLOR_LAYER_DEFAULTS.shadowEnabled
      && color.shadowBlur === COLOR_LAYER_DEFAULTS.shadowBlur
      && color.shadowColor === COLOR_LAYER_DEFAULTS.shadowColor
      && color.shadowOffsetX === COLOR_LAYER_DEFAULTS.shadowOffsetX
      && color.shadowOffsetY === COLOR_LAYER_DEFAULTS.shadowOffsetY
      && color.scale === COLOR_LAYER_DEFAULTS.scale
      && color.offsetX === COLOR_LAYER_DEFAULTS.offsetX
      && color.offsetY === COLOR_LAYER_DEFAULTS.offsetY
      && color.rotation === COLOR_LAYER_DEFAULTS.rotation
      && layerParamModulationsAtDefaults(layer)
    )
  }
  return true
}

function imageLayersMatch(a: ImageLayer, b: ImageLayer): boolean {
  return (
    a.visible === b.visible
    && a.opacity === b.opacity
    && a.locked === b.locked
    && imageLayerFit(a) === imageLayerFit(b)
    && a.scale === b.scale
    && a.offsetX === b.offsetX
    && a.offsetY === b.offsetY
    && a.rotation === b.rotation
    && a.flipH === b.flipH
    && a.flipV === b.flipV
    && a.tint === b.tint
    && a.filmGrain === b.filmGrain
    && a.glitch === b.glitch
    && paramModulationsMatchBaseline(a, b)
  )
}

function textLayersMatch(a: TextLayer, b: TextLayer): boolean {
  return (
    a.visible === b.visible
    && a.opacity === b.opacity
    && a.locked === b.locked
    && a.text === b.text
    && a.color === b.color
    && a.fontSize === b.fontSize
    && a.fontFamily === b.fontFamily
    && a.fontWeight === b.fontWeight
    && a.textAlign === b.textAlign
    && a.scale === b.scale
    && a.offsetX === b.offsetX
    && a.offsetY === b.offsetY
    && a.rotation === b.rotation
    && paramModulationsMatchBaseline(a, b)
  )
}

function timerLayersMatch(a: TimerLayer, b: TimerLayer): boolean {
  return (
    a.visible === b.visible
    && a.opacity === b.opacity
    && a.locked === b.locked
    && a.placeholder === b.placeholder
    && a.color === b.color
    && a.fontSize === b.fontSize
    && a.fontFamily === b.fontFamily
    && a.fontWeight === b.fontWeight
    && a.textAlign === b.textAlign
    && a.scale === b.scale
    && a.offsetX === b.offsetX
    && a.offsetY === b.offsetY
    && a.rotation === b.rotation
    && paramModulationsMatchBaseline(a, b)
  )
}

function circularBarsLayersMatch(a: CircularBarsLayer, b: CircularBarsLayer): boolean {
  return (
    a.visible === b.visible
    && a.opacity === b.opacity
    && a.locked === b.locked
    && a.innerRadius === b.innerRadius
    && a.maxBarLength === b.maxBarLength
    && a.barCount === b.barCount
    && a.ringCount === b.ringCount
    && a.barWidth === b.barWidth
    && a.rotationSpeed === b.rotationSpeed
    && a.style === b.style
    && a.scale === b.scale
    && a.offsetX === b.offsetX
    && a.offsetY === b.offsetY
    && a.rotation === b.rotation
    && a.highPassHz === b.highPassHz
    && a.lowPassHz === b.lowPassHz
    && a.primaryColor === b.primaryColor
    && a.secondaryColor === b.secondaryColor
    && paramModulationsMatchBaseline(a, b)
  )
}

function colorLayersMatch(a: ColorLayer, b: ColorLayer): boolean {
  return (
    a.visible === b.visible
    && a.opacity === b.opacity
    && a.locked === b.locked
    && a.fillType === b.fillType
    && a.solidColor === b.solidColor
    && a.gradientStartColor === b.gradientStartColor
    && a.gradientEndColor === b.gradientEndColor
    && a.gradientAngle === b.gradientAngle
    && a.width === b.width
    && a.height === b.height
    && a.borderWidth === b.borderWidth
    && a.borderColor === b.borderColor
    && a.borderRadius === b.borderRadius
    && a.blur === b.blur
    && a.shadowEnabled === b.shadowEnabled
    && a.shadowBlur === b.shadowBlur
    && a.shadowColor === b.shadowColor
    && a.shadowOffsetX === b.shadowOffsetX
    && a.shadowOffsetY === b.shadowOffsetY
    && a.scale === b.scale
    && a.offsetX === b.offsetX
    && a.offsetY === b.offsetY
    && a.rotation === b.rotation
    && paramModulationsMatchBaseline(a, b)
  )
}

export function layersMatchResetBaseline(layer: VisualizerLayer, baseline: VisualizerLayer): boolean {
  if (layer.type !== baseline.type) return false
  if (layer.type === 'image') return imageLayersMatch(layer as ImageLayer, baseline as ImageLayer)
  if (layer.type === 'text') return textLayersMatch(layer as TextLayer, baseline as TextLayer)
  if (layer.type === 'timer') return timerLayersMatch(layer as TimerLayer, baseline as TimerLayer)
  if (layer.type === 'circularBars') {
    return circularBarsLayersMatch(layer as CircularBarsLayer, baseline as CircularBarsLayer)
  }
  if (layer.type === 'color') {
    return colorLayersMatch(layer as ColorLayer, baseline as ColorLayer)
  }
  return true
}

export function isLayerAtResetBaseline(
  layer: VisualizerLayer,
  baseline?: VisualizerLayer | null,
): boolean {
  if (baseline && baseline.type === layer.type) {
    return layersMatchResetBaseline(layer, baseline)
  }
  return isLayerAtFactoryDefaults(layer)
}

export function layerResetValue<T>(
  layer: VisualizerLayer,
  baseline: VisualizerLayer | undefined,
  read: (layer: VisualizerLayer) => T,
  factoryDefault: T,
): T {
  if (baseline && baseline.type === layer.type) return read(baseline)
  return factoryDefault
}
