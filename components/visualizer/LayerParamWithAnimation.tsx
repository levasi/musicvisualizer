'use client'

import type { LayerType, VisualizerLayer } from '@/types/layers'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import type { LayerParamKey, LayerParamModulations } from '@/types/layerParamModulation'
import { RangeWithTooltip } from '@/components/visualizer/RangeWithTooltip'
import { LayerParamModulationButton } from '@/components/visualizer/LayerParamModulationButton'
import { layerParamGroupClassName } from '@/components/visualizer/layerOptionsLayout'
import { Label } from '@/components/ui/label'

export { layerParamGroupClassName } from '@/components/visualizer/layerOptionsLayout'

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
  onValueChange,
  onPatchModulations,
}: LayerParamWithAnimationProps) {
  return (
    <div className={layerParamGroupClassName}>
      <span className="flex items-center justify-between gap-2 w-full text-[10px] uppercase tracking-wider text-muted-foreground">
        <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">
          {label}
        </Label>
        <button
          type="button"
          className={resetBtnClass}
          title="Reset to default"
          disabled={value === defaultValue}
          onClick={(e) => {
            e.stopPropagation()
            onValueChange(defaultValue)
          }}
        >
          ×
        </button>
      </span>
      <RangeWithTooltip
        value={value}
        min={min}
        max={max}
        step={step}
        format={format}
        onChange={onValueChange}
      />
      <LayerParamModulationButton
        grouped
        layer={layer}
        layerType={layerType}
        paramKey={paramKey}
        frequencyBands={frequencyBands}
        onPatch={onPatchModulations}
      />
    </div>
  )
}
