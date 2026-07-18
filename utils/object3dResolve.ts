import type { Object3DLayer, Text3DFontWeight, Text3DLayer, Text3DShadingStyle } from '@/types/layers'
import { TEXT3D_LAYER_DEFAULTS, createText3DLayer } from '@/types/layers'
import type { Object3DTemplate, Object3DTemplateData } from '@/types/object3dTemplate'
import {
  BUILTIN_DEFAULT_TEXT_TEMPLATE_ID,
  createBuiltinDefaultTextTemplate,
  defaultObject3DOptionValues,
} from '@/types/object3dTemplate'

export function mergeObject3DOptionValues(
  template: Object3DTemplate | Object3DTemplateData | null | undefined,
  optionValues?: Record<string, number | string | boolean>,
): Record<string, number | string | boolean> {
  const data = template && 'data' in template ? template.data : template
  const defs = data?.optionDefs ?? []
  return {
    ...defaultObject3DOptionValues(defs),
    ...(data?.defaultOptionValues ?? {}),
    ...(optionValues ?? {}),
  }
}

function asString(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

/**
 * Resolve an object3d (or legacy text3d) layer + template into the Text3DLayer
 * shape the text geometry path expects.
 */
export function resolveText3DFromObject3D(
  layer: Object3DLayer,
  template: Object3DTemplate | null | undefined,
): Text3DLayer {
  const t = template ?? createBuiltinDefaultTextTemplate()
  const data = t.data
  const opts = mergeObject3DOptionValues(t, layer.optionValues)

  const shadingRaw = asString(opts.shadingStyle, data.shadingStyle ?? 'soft')
  const shadingStyle: Text3DShadingStyle =
    shadingRaw === 'flat' || shadingRaw === 'glossy' ? shadingRaw : 'soft'
  const fontWeight: Text3DFontWeight =
    asString(opts.fontWeight, data.fontWeight ?? 'regular') === 'bold' ? 'bold' : 'regular'

  return createText3DLayer({
    id: layer.id,
    name: layer.name,
    visible: layer.visible,
    opacity: layer.opacity,
    locked: layer.locked,
    text: layer.text ?? data.previewText ?? TEXT3D_LAYER_DEFAULTS.text,
    fontId: asString(opts.fontId, data.fontId ?? TEXT3D_LAYER_DEFAULTS.fontId),
    fontWeight,
    extrudeDepth: asNumber(opts.extrudeDepth, data.extrudeDepth ?? TEXT3D_LAYER_DEFAULTS.extrudeDepth),
    bevelEnabled: asBoolean(opts.bevelEnabled, data.bevelEnabled ?? TEXT3D_LAYER_DEFAULTS.bevelEnabled),
    bevelSize: asNumber(opts.bevelSize, data.bevelSize ?? TEXT3D_LAYER_DEFAULTS.bevelSize),
    bevelSegments: asNumber(
      opts.bevelSegments,
      data.bevelSegments ?? TEXT3D_LAYER_DEFAULTS.bevelSegments,
    ),
    curveSegments: asNumber(
      opts.curveSegments,
      data.curveSegments ?? TEXT3D_LAYER_DEFAULTS.curveSegments,
    ),
    offsetX: layer.offsetX,
    offsetY: layer.offsetY,
    scale: layer.scale,
    rotationX: layer.rotationX,
    rotationY: layer.rotationY,
    rotationZ: layer.rotationZ,
    color: asString(opts.color, '#ffffff'),
    shadingStyle,
    emissiveColor: asString(opts.emissiveColor, '#000000'),
    emissiveIntensity: asNumber(opts.emissiveIntensity, 0),
    perspectiveStrength: asNumber(
      opts.perspectiveStrength,
      data.perspectiveStrength ?? TEXT3D_LAYER_DEFAULTS.perspectiveStrength,
    ),
    paramModulations: layer.paramModulations,
    audioAnimation: layer.audioAnimation,
  })
}

/** Convert a legacy text3d layer into a soft-referenced object3d layer. */
export function migrateText3DLayerToObject3D(layer: Text3DLayer): Object3DLayer {
  return {
    id: layer.id,
    name: layer.name,
    type: 'object3d',
    visible: layer.visible,
    opacity: layer.opacity,
    locked: layer.locked,
    templateId: BUILTIN_DEFAULT_TEXT_TEMPLATE_ID,
    text: layer.text,
    optionValues: {
      color: layer.color,
      emissiveColor: layer.emissiveColor,
      emissiveIntensity: layer.emissiveIntensity,
      fontId: layer.fontId,
      fontWeight: layer.fontWeight,
      extrudeDepth: layer.extrudeDepth,
      bevelEnabled: layer.bevelEnabled,
      bevelSize: layer.bevelSize,
      bevelSegments: layer.bevelSegments,
      curveSegments: layer.curveSegments,
      shadingStyle: layer.shadingStyle,
      perspectiveStrength: layer.perspectiveStrength,
    },
    offsetX: layer.offsetX,
    offsetY: layer.offsetY,
    scale: layer.scale,
    rotationX: layer.rotationX,
    rotationY: layer.rotationY,
    rotationZ: layer.rotationZ,
    paramModulations: layer.paramModulations,
    audioAnimation: layer.audioAnimation,
  }
}

export function createObject3DLayerFromTemplate(
  template: Object3DTemplate,
  partial?: Partial<Object3DLayer>,
): Object3DLayer {
  const transform = template.data.defaultTransform ?? {}
  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: partial?.name ?? template.name.slice(0, 8),
    type: 'object3d',
    visible: partial?.visible ?? true,
    opacity: partial?.opacity ?? transform.opacity ?? 1,
    locked: partial?.locked ?? false,
    templateId: template.id,
    optionValues: {
      ...mergeObject3DOptionValues(template),
      ...(partial?.optionValues ?? {}),
    },
    text: partial?.text ?? template.data.previewText,
    offsetX: partial?.offsetX ?? transform.offsetX ?? 0,
    offsetY: partial?.offsetY ?? transform.offsetY ?? 0,
    scale: partial?.scale ?? transform.scale ?? 1,
    rotationX: partial?.rotationX ?? transform.rotationX ?? 0,
    rotationY: partial?.rotationY ?? transform.rotationY ?? 25,
    rotationZ: partial?.rotationZ ?? transform.rotationZ ?? 0,
    paramModulations: partial?.paramModulations,
    audioAnimation: partial?.audioAnimation ?? {
      scale: [],
      position: [],
      rotation: [],
      opacity: [],
    },
  }
}
