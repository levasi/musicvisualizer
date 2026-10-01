import type { BaseLayer, LayerType } from '~/types/layers'

export type SpecificControlInput = 'range' | 'color' | 'toggle'

/** Declares one configurator control and which VisualizerSettings property it edits. */
export interface SpecificControl {
  id: string
  label: string
  /** Dot path into VisualizerSettings, e.g. `circularSpectrum.ringCount`. */
  property: string
  input: SpecificControlInput
  min?: number
  max?: number
  step?: number
}

/**
 * Template metadata layer — not rendered. Declares which inputs the configurator
 * should show and which project settings they control.
 */
export interface SpecificLayer extends BaseLayer {
  type: 'specific'
  controls: SpecificControl[]
}

export const SPECIFIC_LAYER_DEFAULTS = {
  locked: false,
  name: 'specific',
  visible: true,
  opacity: 1,
  controls: [] as SpecificControl[],
} as const

function assertString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback
}

function normalizeControl(input: Partial<SpecificControl>, index: number): SpecificControl | null {
  const property = assertString(input.property, '')
  if (!property) return null

  const inputType: SpecificControlInput =
    input.input === 'color' || input.input === 'toggle' ? input.input : 'range'

  const control: SpecificControl = {
    id: assertString(input.id, `control-${index}`),
    label: assertString(input.label, 'Setting'),
    property,
    input: inputType,
  }

  if (inputType === 'range') {
    control.min = Number.isFinite(Number(input.min)) ? Number(input.min) : 0
    control.max = Number.isFinite(Number(input.max)) ? Number(input.max) : 1
    control.step = Number.isFinite(Number(input.step)) ? Number(input.step) : 0.01
  }

  return control
}

export function normalizeSpecificControls(input?: Partial<SpecificControl>[]): SpecificControl[] {
  if (!Array.isArray(input)) return []
  return input
    .map((control, index) => normalizeControl(control, index))
    .filter((control): control is SpecificControl => control !== null)
}

export function createSpecificLayer(partial?: Partial<SpecificLayer>): SpecificLayer {
  return {
    id: partial?.id ?? crypto.randomUUID(),
    name: partial?.name ?? SPECIFIC_LAYER_DEFAULTS.name,
    type: 'specific',
    visible: partial?.visible ?? SPECIFIC_LAYER_DEFAULTS.visible,
    opacity: partial?.opacity ?? SPECIFIC_LAYER_DEFAULTS.opacity,
    locked: partial?.locked ?? SPECIFIC_LAYER_DEFAULTS.locked,
    scaleX: partial?.scaleX ?? 1,
    scaleY: partial?.scaleY ?? 1,
    controls: normalizeSpecificControls(partial?.controls),
    paramModulations: partial?.paramModulations,
  }
}

export function normalizeSpecificLayer(partial: Partial<SpecificLayer>): SpecificLayer {
  return createSpecificLayer(partial)
}

export function specificLayerContentKey(layer: SpecificLayer): string {
  return JSON.stringify(layer.controls)
}

export function isSpecificLayer(layer: { type: LayerType }): layer is SpecificLayer {
  return layer.type === 'specific'
}
