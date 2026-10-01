import type {
  CircularBarsLayer,
  ColorLayer,
  ImageLayer,
  Object3DLayer,
  ShapeLayer,
  Text3DLayer,
  TextLayer,
  TimerLayer,
  VideoLayer,
  VisualizerLayer,
} from '@/types/layers'
import {
  CIRCULAR_BARS_LAYER_DEFAULTS,
  COLOR_LAYER_DEFAULTS,
  IMAGE_LAYER_DEFAULTS,
  OBJECT3D_LAYER_DEFAULTS,
  SHAPE_LAYER_DEFAULTS,
  TEXT3D_LAYER_DEFAULTS,
  TEXT_LAYER_DEFAULTS,
  TIMER_LAYER_DEFAULTS,
  VIDEO_LAYER_DEFAULTS,
  imageLayerFit,
  videoLayerFit,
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
  if (layer.type === 'video') {
    const video = layer as VideoLayer
    return (
      layer.visible === VIDEO_LAYER_DEFAULTS.visible
      && layer.opacity === VIDEO_LAYER_DEFAULTS.opacity
      && layer.locked === VIDEO_LAYER_DEFAULTS.locked
      && videoLayerFit(video) === VIDEO_LAYER_DEFAULTS.fit
      && video.scale === VIDEO_LAYER_DEFAULTS.scale
      && video.offsetX === VIDEO_LAYER_DEFAULTS.offsetX
      && video.offsetY === VIDEO_LAYER_DEFAULTS.offsetY
      && video.rotation === VIDEO_LAYER_DEFAULTS.rotation
      && video.flipH === VIDEO_LAYER_DEFAULTS.flipH
      && video.flipV === VIDEO_LAYER_DEFAULTS.flipV
      && video.tint === VIDEO_LAYER_DEFAULTS.tint
      && video.filmGrain === VIDEO_LAYER_DEFAULTS.filmGrain
      && video.glitch === VIDEO_LAYER_DEFAULTS.glitch
      && video.muted === VIDEO_LAYER_DEFAULTS.muted
      && video.loop === VIDEO_LAYER_DEFAULTS.loop
      && video.syncToAudio === VIDEO_LAYER_DEFAULTS.syncToAudio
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
      && text.fontStyle === TEXT_LAYER_DEFAULTS.fontStyle
      && text.letterSpacing === TEXT_LAYER_DEFAULTS.letterSpacing
      && text.lineHeight === TEXT_LAYER_DEFAULTS.lineHeight
      && text.textTransform === TEXT_LAYER_DEFAULTS.textTransform
      && text.textAlign === TEXT_LAYER_DEFAULTS.textAlign
      && text.strokeWidth === TEXT_LAYER_DEFAULTS.strokeWidth
      && text.strokeColor === TEXT_LAYER_DEFAULTS.strokeColor
      && text.shadowEnabled === TEXT_LAYER_DEFAULTS.shadowEnabled
      && text.shadowBlur === TEXT_LAYER_DEFAULTS.shadowBlur
      && text.shadowColor === TEXT_LAYER_DEFAULTS.shadowColor
      && text.shadowOffsetX === TEXT_LAYER_DEFAULTS.shadowOffsetX
      && text.shadowOffsetY === TEXT_LAYER_DEFAULTS.shadowOffsetY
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
      && timer.fontStyle === TIMER_LAYER_DEFAULTS.fontStyle
      && timer.letterSpacing === TIMER_LAYER_DEFAULTS.letterSpacing
      && timer.lineHeight === TIMER_LAYER_DEFAULTS.lineHeight
      && timer.textTransform === TIMER_LAYER_DEFAULTS.textTransform
      && timer.textAlign === TIMER_LAYER_DEFAULTS.textAlign
      && timer.strokeWidth === TIMER_LAYER_DEFAULTS.strokeWidth
      && timer.strokeColor === TIMER_LAYER_DEFAULTS.strokeColor
      && timer.shadowEnabled === TIMER_LAYER_DEFAULTS.shadowEnabled
      && timer.shadowBlur === TIMER_LAYER_DEFAULTS.shadowBlur
      && timer.shadowColor === TIMER_LAYER_DEFAULTS.shadowColor
      && timer.shadowOffsetX === TIMER_LAYER_DEFAULTS.shadowOffsetX
      && timer.shadowOffsetY === TIMER_LAYER_DEFAULTS.shadowOffsetY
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
  if (layer.type === 'shape') {
    const shape = layer as ShapeLayer
    return (
      layer.visible === SHAPE_LAYER_DEFAULTS.visible
      && layer.opacity === SHAPE_LAYER_DEFAULTS.opacity
      && layer.locked === SHAPE_LAYER_DEFAULTS.locked
      && shape.shape === SHAPE_LAYER_DEFAULTS.shape
      && shape.fillColor === SHAPE_LAYER_DEFAULTS.fillColor
      && shape.strokeColor === SHAPE_LAYER_DEFAULTS.strokeColor
      && shape.strokeWidth === SHAPE_LAYER_DEFAULTS.strokeWidth
      && shape.width === SHAPE_LAYER_DEFAULTS.width
      && shape.height === SHAPE_LAYER_DEFAULTS.height
      && shape.cornerRadius === SHAPE_LAYER_DEFAULTS.cornerRadius
      && shape.starPoints === SHAPE_LAYER_DEFAULTS.starPoints
      && shape.scale === SHAPE_LAYER_DEFAULTS.scale
      && shape.offsetX === SHAPE_LAYER_DEFAULTS.offsetX
      && shape.offsetY === SHAPE_LAYER_DEFAULTS.offsetY
      && shape.rotation === SHAPE_LAYER_DEFAULTS.rotation
      && layerParamModulationsAtDefaults(layer)
    )
  }
  if (layer.type === 'text3d') {
    const text3d = layer as Text3DLayer
    return (
      layer.visible === TEXT3D_LAYER_DEFAULTS.visible
      && layer.opacity === TEXT3D_LAYER_DEFAULTS.opacity
      && layer.locked === TEXT3D_LAYER_DEFAULTS.locked
      && text3d.text === TEXT3D_LAYER_DEFAULTS.text
      && text3d.fontId === TEXT3D_LAYER_DEFAULTS.fontId
      && text3d.fontWeight === TEXT3D_LAYER_DEFAULTS.fontWeight
      && text3d.extrudeDepth === TEXT3D_LAYER_DEFAULTS.extrudeDepth
      && text3d.bevelEnabled === TEXT3D_LAYER_DEFAULTS.bevelEnabled
      && text3d.bevelSize === TEXT3D_LAYER_DEFAULTS.bevelSize
      && text3d.bevelSegments === TEXT3D_LAYER_DEFAULTS.bevelSegments
      && text3d.curveSegments === TEXT3D_LAYER_DEFAULTS.curveSegments
      && text3d.offsetX === TEXT3D_LAYER_DEFAULTS.offsetX
      && text3d.offsetY === TEXT3D_LAYER_DEFAULTS.offsetY
      && text3d.scale === TEXT3D_LAYER_DEFAULTS.scale
      && text3d.rotationX === TEXT3D_LAYER_DEFAULTS.rotationX
      && text3d.rotationY === TEXT3D_LAYER_DEFAULTS.rotationY
      && text3d.rotationZ === TEXT3D_LAYER_DEFAULTS.rotationZ
      && text3d.color === TEXT3D_LAYER_DEFAULTS.color
      && text3d.shadingStyle === TEXT3D_LAYER_DEFAULTS.shadingStyle
      && text3d.emissiveColor === TEXT3D_LAYER_DEFAULTS.emissiveColor
      && text3d.emissiveIntensity === TEXT3D_LAYER_DEFAULTS.emissiveIntensity
      && text3d.perspectiveStrength === TEXT3D_LAYER_DEFAULTS.perspectiveStrength
      && layerParamModulationsAtDefaults(layer)
    )
  }
  if (layer.type === 'object3d') {
    const object3d = layer as Object3DLayer
    return (
      layer.visible === OBJECT3D_LAYER_DEFAULTS.visible
      && layer.opacity === OBJECT3D_LAYER_DEFAULTS.opacity
      && layer.locked === OBJECT3D_LAYER_DEFAULTS.locked
      && object3d.offsetX === OBJECT3D_LAYER_DEFAULTS.offsetX
      && object3d.offsetY === OBJECT3D_LAYER_DEFAULTS.offsetY
      && object3d.scale === OBJECT3D_LAYER_DEFAULTS.scale
      && object3d.rotationX === OBJECT3D_LAYER_DEFAULTS.rotationX
      && object3d.rotationY === OBJECT3D_LAYER_DEFAULTS.rotationY
      && object3d.rotationZ === OBJECT3D_LAYER_DEFAULTS.rotationZ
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

function videoLayersMatch(a: VideoLayer, b: VideoLayer): boolean {
  return (
    a.visible === b.visible
    && a.opacity === b.opacity
    && a.locked === b.locked
    && videoLayerFit(a) === videoLayerFit(b)
    && a.scale === b.scale
    && a.offsetX === b.offsetX
    && a.offsetY === b.offsetY
    && a.rotation === b.rotation
    && a.flipH === b.flipH
    && a.flipV === b.flipV
    && a.tint === b.tint
    && a.filmGrain === b.filmGrain
    && a.glitch === b.glitch
    && a.muted === b.muted
    && a.loop === b.loop
    && a.syncToAudio === b.syncToAudio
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
    && a.fontStyle === b.fontStyle
    && a.letterSpacing === b.letterSpacing
    && a.lineHeight === b.lineHeight
    && a.textTransform === b.textTransform
    && a.textAlign === b.textAlign
    && a.strokeWidth === b.strokeWidth
    && a.strokeColor === b.strokeColor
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
    && a.fontStyle === b.fontStyle
    && a.letterSpacing === b.letterSpacing
    && a.lineHeight === b.lineHeight
    && a.textTransform === b.textTransform
    && a.textAlign === b.textAlign
    && a.strokeWidth === b.strokeWidth
    && a.strokeColor === b.strokeColor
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

function shapeLayersMatch(a: ShapeLayer, b: ShapeLayer): boolean {
  return (
    a.visible === b.visible
    && a.opacity === b.opacity
    && a.locked === b.locked
    && a.shape === b.shape
    && a.fillColor === b.fillColor
    && a.strokeColor === b.strokeColor
    && a.strokeWidth === b.strokeWidth
    && a.width === b.width
    && a.height === b.height
    && a.cornerRadius === b.cornerRadius
    && a.starPoints === b.starPoints
    && a.scale === b.scale
    && a.offsetX === b.offsetX
    && a.offsetY === b.offsetY
    && a.rotation === b.rotation
    && paramModulationsMatchBaseline(a, b)
  )
}

function text3dLayersMatch(a: Text3DLayer, b: Text3DLayer): boolean {
  return (
    a.visible === b.visible
    && a.opacity === b.opacity
    && a.locked === b.locked
    && a.text === b.text
    && a.fontId === b.fontId
    && a.fontWeight === b.fontWeight
    && a.extrudeDepth === b.extrudeDepth
    && a.bevelEnabled === b.bevelEnabled
    && a.bevelSize === b.bevelSize
    && a.bevelSegments === b.bevelSegments
    && a.curveSegments === b.curveSegments
    && a.offsetX === b.offsetX
    && a.offsetY === b.offsetY
    && a.scale === b.scale
    && a.rotationX === b.rotationX
    && a.rotationY === b.rotationY
    && a.rotationZ === b.rotationZ
    && a.color === b.color
    && a.shadingStyle === b.shadingStyle
    && a.emissiveColor === b.emissiveColor
    && a.emissiveIntensity === b.emissiveIntensity
    && a.perspectiveStrength === b.perspectiveStrength
    && paramModulationsMatchBaseline(a, b)
  )
}

function object3dLayersMatch(a: Object3DLayer, b: Object3DLayer): boolean {
  return (
    a.visible === b.visible
    && a.opacity === b.opacity
    && a.locked === b.locked
    && a.templateId === b.templateId
    && a.text === b.text
    && a.offsetX === b.offsetX
    && a.offsetY === b.offsetY
    && a.scale === b.scale
    && a.rotationX === b.rotationX
    && a.rotationY === b.rotationY
    && a.rotationZ === b.rotationZ
    && JSON.stringify(a.optionValues) === JSON.stringify(b.optionValues)
    && paramModulationsMatchBaseline(a, b)
  )
}

export function layersMatchResetBaseline(layer: VisualizerLayer, baseline: VisualizerLayer): boolean {
  if (layer.type !== baseline.type) return false
  if (layer.type === 'image') return imageLayersMatch(layer as ImageLayer, baseline as ImageLayer)
  if (layer.type === 'video') return videoLayersMatch(layer as VideoLayer, baseline as VideoLayer)
  if (layer.type === 'text') return textLayersMatch(layer as TextLayer, baseline as TextLayer)
  if (layer.type === 'timer') return timerLayersMatch(layer as TimerLayer, baseline as TimerLayer)
  if (layer.type === 'circularBars') {
    return circularBarsLayersMatch(layer as CircularBarsLayer, baseline as CircularBarsLayer)
  }
  if (layer.type === 'color') {
    return colorLayersMatch(layer as ColorLayer, baseline as ColorLayer)
  }
  if (layer.type === 'shape') {
    return shapeLayersMatch(layer as ShapeLayer, baseline as ShapeLayer)
  }
  if (layer.type === 'text3d') {
    return text3dLayersMatch(layer as Text3DLayer, baseline as Text3DLayer)
  }
  if (layer.type === 'object3d') {
    return object3dLayersMatch(layer as Object3DLayer, baseline as Object3DLayer)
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
