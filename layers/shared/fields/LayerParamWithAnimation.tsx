'use client'

import { useMemo } from 'react'
import type { LayerType, VisualizerLayer } from '@/types/layers'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import {
  LAYER_PARAM_KEYS_BY_TYPE,
  paramRangesFor,
  type LayerParamKey,
  type LayerParamModulations,
  type RangeParamKey,
} from '@/types/layerParamModulation'
import { RangeWithTooltip } from '@/components/ui/RangeWithTooltip'
import { LayerParamModulationButton } from '@/layers/shared/fields/LayerParamModulationButton'
import {
  LayerFieldResetButton,
  layerParamGroupClassName,
} from '@/layers/shared/fields/layerOptionsLayout'
import { Label } from '@/components/ui/label'
import {
  paramModulationEquals,
  paramModulationIsDefault,
  resolveParamModulation,
} from '@/layers/shared/layerParamModulation'

export interface LayerParamWithAnimationProps {
  label: string
  layer: VisualizerLayer
  layerType: LayerType
  /** Builtin key or a range-table key; animation controls show only for animatable keys. */
  paramKey: LayerParamKey | RangeParamKey
  frequencyBands: SpectrumFrequencyBand[]
  value: number
  defaultValue: number
  /** Default to the layer's `*_PARAM_RANGES` entry for `paramKey`. */
  min?: number
  max?: number
  step?: number
  format: (value: number) => string
  resetBtnClass: string
  baselineLayer?: VisualizerLayer
  onValueChange: (value: number) => void
  onPatchModulations: (mod: LayerParamModulations) => void
}

export function LayerParamWithAnimation({
  label,
  layer,
  layerType,
  paramKey,
  frequencyBands,
  value,
  defaultValue,
  min,
  max,
  step,
  format,
  resetBtnClass,
  baselineLayer,
  onValueChange,
  onPatchModulations,
}: LayerParamWithAnimationProps) {
  const range = paramRangesFor(layerType)?.[paramKey]
  const animatable = LAYER_PARAM_KEYS_BY_TYPE[layerType].includes(paramKey as LayerParamKey)
  const modKey = paramKey as LayerParamKey
  const resolved = useMemo(() => resolveParamModulation(layer, modKey), [layer, modKey])
  const baselineResolved = useMemo(
    () => (baselineLayer ? resolveParamModulation(baselineLayer, modKey) : null),
    [baselineLayer, modKey],
  )
  const animationActive = animatable && (baselineResolved
    ? !paramModulationEquals(resolved, baselineResolved)
    : !paramModulationIsDefault(resolved))

  return (
    <div className={layerParamGroupClassName}>
      <span className="layer-field-row studio-section-label">
        <Label className="studio-section-label layer-param-group-label">
          {label}
          {animationActive ? (
            <span className="layer-param-group-dot" aria-label="Animation active" />
          ) : null}
        </Label>
        <LayerFieldResetButton
          className={resetBtnClass}
          title="Reset value"
          disabled={value === defaultValue}
          onReset={() => onValueChange(defaultValue)}
        />
      </span>
      <RangeWithTooltip
        value={value}
        // Canvas handles can scale past the slider range; stretch it so the thumb shows the real value.
        min={Math.min(min ?? range?.min ?? 0, value)}
        max={Math.max(max ?? range?.max ?? 1, value)}
        step={step ?? range?.step ?? 0.01}
        format={format}
        aria-label={label}
        onChange={onValueChange}
      />
      {animatable && (
        <LayerParamModulationButton
          layer={layer}
          layerType={layerType}
          paramKey={modKey}
          frequencyBands={frequencyBands}
          onPatch={onPatchModulations}
        />
      )}
    </div>
  )
}
