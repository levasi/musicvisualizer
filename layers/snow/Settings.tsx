'use client'

import {
  SNOW_LAYER_DEFAULTS,
  SNOW_PARAM_RANGES,
  type SnowLayer,
} from '@/layers/snow/model'
import type { LayerParamModulations } from '@/types/layerParamModulation'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import { LayerRangeField } from '@/components/visualizer/LayerRangeField'
import { LayerParamWithAnimation } from '@/components/visualizer/LayerParamWithAnimation'
import { LayerColorField } from '@/components/visualizer/LayerColorField'
import {
  formatOffsetValue,
  formatOpacityValue,
  formatRotationValue,
  formatScaleValue,
} from '@/utils/layerParamFormatters'
import {
  layerOptionsDivideStackClassName,
  layerOptionsSectionClassName,
} from '@/components/visualizer/layerOptionsLayout'
import { cn } from '@/lib/utils'

interface SnowLayerSettingsProps {
  layer: SnowLayer
  baselineLayer?: SnowLayer
  frequencyBands: SpectrumFrequencyBand[]
  layerFieldResetBtnClass: string
  studio?: boolean
  onPatch: (partial: Partial<SnowLayer>) => void
  onPatchModulations: (mod: LayerParamModulations) => void
}

function formatPct(v: number) {
  return `${Math.round(v * 100)}%`
}

export function SnowLayerSettings({
  layer,
  baselineLayer,
  frequencyBands,
  layerFieldResetBtnClass,
  studio = false,
  onPatch,
  onPatchModulations,
}: SnowLayerSettingsProps) {
  const defaults = SNOW_LAYER_DEFAULTS
  const resetValue = <T,>(read: (entry: SnowLayer) => T, factoryDefault: T): T =>
    baselineLayer ? read(baselineLayer) : factoryDefault
  const divideStack = layerOptionsDivideStackClassName(studio)

  return (
    <div>
      <div className={cn(layerOptionsSectionClassName, 'layer-options-section-spaced')}>
        {(
          [
            ['density', 'Density', formatPct] as const,
            ['size', 'Size', formatPct] as const,
            ['speed', 'Speed', formatPct] as const,
            ['wind', 'Wind', (v: number) => v.toFixed(2)] as const,
            ['sway', 'Sway', formatPct] as const,
          ] satisfies ReadonlyArray<
            readonly [
              keyof typeof SNOW_PARAM_RANGES & keyof SnowLayer,
              string,
              (v: number) => string,
            ]
          >
        ).map(([key, label, format]) => {
          const range = SNOW_PARAM_RANGES[key]
          return (
            <LayerRangeField
              key={key}
              label={label}
              value={layer[key]}
              defaultValue={resetValue((entry) => entry[key], defaults[key])}
              min={range.min}
              max={range.max}
              step={range.step}
              format={format}
              showValue
              resetBtnClass={layerFieldResetBtnClass}
              onChange={(value) => onPatch({ [key]: value })}
            />
          )
        })}
      </div>

      <div className={cn(layerOptionsSectionClassName, 'layer-options-section-spaced')}>
        <LayerColorField
          label="Color"
          value={layer.color}
          defaultValue={resetValue((entry) => entry.color, defaults.color)}
          resetBtnClass={layerFieldResetBtnClass}
          onChange={(color) => onPatch({ color })}
        />

        <LayerRangeField
          label="Glow"
          value={layer.glow}
          defaultValue={resetValue((entry) => entry.glow, defaults.glow)}
          min={SNOW_PARAM_RANGES.glow.min}
          max={SNOW_PARAM_RANGES.glow.max}
          step={SNOW_PARAM_RANGES.glow.step}
          format={formatPct}
          showValue
          resetBtnClass={layerFieldResetBtnClass}
          onChange={(glow) => onPatch({ glow })}
        />

        <LayerParamWithAnimation
          label="Brightness"
          layer={layer}
          layerType="snow"
          paramKey="intensity"
          frequencyBands={frequencyBands}
          value={layer.brightness}
          defaultValue={resetValue((entry) => entry.brightness, defaults.brightness)}
          min={SNOW_PARAM_RANGES.brightness.min}
          max={SNOW_PARAM_RANGES.brightness.max}
          step={SNOW_PARAM_RANGES.brightness.step}
          format={formatPct}
          resetBtnClass={layerFieldResetBtnClass}
          baselineLayer={baselineLayer}
          onValueChange={(brightness) => onPatch({ brightness })}
          onPatchModulations={onPatchModulations}
        />
      </div>

      <div className={divideStack}>
        {(
          [
            ['scale', 'Scale', formatScaleValue] as const,
            ['offsetX', 'Position X', formatOffsetValue] as const,
            ['offsetY', 'Position Y', formatOffsetValue] as const,
            ['rotation', 'Rotation', formatRotationValue] as const,
            ['opacity', 'Opacity', formatOpacityValue] as const,
          ] satisfies ReadonlyArray<
            readonly [
              keyof typeof SNOW_PARAM_RANGES & keyof SnowLayer,
              string,
              (v: number) => string,
            ]
          >
        ).map(([key, label, format]) => {
          const range = SNOW_PARAM_RANGES[key]
          return (
            <LayerRangeField
              key={key}
              label={label}
              value={layer[key]}
              defaultValue={resetValue((entry) => entry[key], defaults[key])}
              min={range.min}
              max={range.max}
              step={range.step}
              format={format}
              showValue
              resetBtnClass={layerFieldResetBtnClass}
              onChange={(value) => onPatch({ [key]: value })}
            />
          )
        })}
      </div>
    </div>
  )
}
