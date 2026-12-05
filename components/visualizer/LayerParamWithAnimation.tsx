'use client'

import { useMemo } from 'react'
import type { LayerType, VisualizerLayer } from '@/types/layers'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import type { LayerParamKey, LayerParamModulations } from '@/types/layerParamModulation'
import { RangeWithTooltip } from '@/components/visualizer/RangeWithTooltip'
import { LayerParamModulationButton } from '@/components/visualizer/LayerParamModulationButton'
import { layerParamGroupClassName } from '@/components/visualizer/layerOptionsLayout'
import { Label } from '@/components/ui/label'
import {
  paramModulationEquals,
  paramModulationIsDefault,
  resolveParamModulation,
} from '@/utils/layerParamModulation'

export interface LayerParamWithAnimationProps {
  label: string
  layer: VisualizerLayer
  layerType: LayerType
  paramKey: LayerParamKey
  frequencyBands: SpectrumFrequencyBand[]
  value: number
  defaultValue: number
  min: number
  max: number
  step: number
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
  const resolved = useMemo(() => resolveParamModulation(layer, paramKey), [layer, paramKey])
  const baselineResolved = useMemo(
    () => (baselineLayer ? resolveParamModulation(baselineLayer, paramKey) : null),
    [baselineLayer, paramKey],
  )
  const animationActive = baselineResolved
    ? !paramModulationEquals(resolved, baselineResolved)
    : !paramModulationIsDefault(resolved)

  return (
    <div className={layerParamGroupClassName}>
      <span className="layer-field__row studio-section-label">
        <Label className="studio-section-label layer-param-group__label">
          {label}
          {animationActive ? (
            <span className="layer-param-group__dot" aria-label="Animation active" />
          ) : null}
        </Label>
        <button
          type="button"
          className={resetBtnClass}
          title="Reset value"
          disabled={value === defaultValue}
          onClick={(e) => {
            e.stopPropagation()
            onValueChange(defaultValue)
          }}
        >
          ↺
        </button>
      </span>
      <RangeWithTooltip
        value={value}
        min={min}
        max={max}
        step={step}
        format={format}
        aria-label={label}
        onChange={onValueChange}
      />
      <LayerParamModulationButton
        layer={layer}
        layerType={layerType}
        paramKey={paramKey}
        frequencyBands={frequencyBands}
        baselineLayer={baselineLayer}
        onPatch={onPatchModulations}
      />
    </div>
  )
}
