'use client'

import {
  MIST_LAYER_DEFAULTS,
  MIST_PARAM_RANGES,
  type MistLayer,
} from '@/layers/mist/model'
import type { LayerParamModulations } from '@/types/layerParamModulation'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import { LayerRangeField } from '@/layers/shared/fields/LayerRangeField'
import { LayerParamWithAnimation } from '@/layers/shared/fields/LayerParamWithAnimation'
import { LayerColorField } from '@/layers/shared/fields/LayerColorField'
import {
  formatOffsetValue,
  formatOpacityValue,
  formatRotationValue,
  formatScaleValue,
} from '@/layers/shared/layerParamFormatters'

interface MistLayerSettingsProps {
  layer: MistLayer
  baselineLayer?: MistLayer
  frequencyBands: SpectrumFrequencyBand[]
  layerFieldResetBtnClass: string
  studio?: boolean
  onPatch: (partial: Partial<MistLayer>) => void
  onPatchModulations: (mod: LayerParamModulations) => void
}

function formatPct(v: number) {
  return `${Math.round(v * 100)}%`
}

export function MistLayerSettings({
  layer,
  baselineLayer,
  frequencyBands,
  layerFieldResetBtnClass,
  onPatch,
  onPatchModulations,
}: MistLayerSettingsProps) {
  const defaults = MIST_LAYER_DEFAULTS
  const resetValue = <T,>(read: (entry: MistLayer) => T, factoryDefault: T): T =>
    baselineLayer ? read(baselineLayer) : factoryDefault

  return (
    <>
      {(
        [
          ['density', 'Density', formatPct] as const,
          ['size', 'Size', formatPct] as const,
          ['speed', 'Speed', formatPct] as const,
          ['wind', 'Wind', (v: number) => v.toFixed(2)] as const,
          ['height', 'Height', formatPct] as const,
        ] satisfies ReadonlyArray<
          readonly [
            keyof typeof MIST_PARAM_RANGES & keyof MistLayer,
            string,
            (v: number) => string,
          ]
        >
      ).map(([key, label, format]) => {
        const range = MIST_PARAM_RANGES[key]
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

      <LayerColorField
        label="Color"
        value={layer.color}
        defaultValue={resetValue((entry) => entry.color, defaults.color)}
        resetBtnClass={layerFieldResetBtnClass}
        onChange={(color) => onPatch({ color })}
      />

      <LayerRangeField
        label="Softness"
        value={layer.softness}
        defaultValue={resetValue((entry) => entry.softness, defaults.softness)}
        min={MIST_PARAM_RANGES.softness.min}
        max={MIST_PARAM_RANGES.softness.max}
        step={MIST_PARAM_RANGES.softness.step}
        format={formatPct}
        showValue
        resetBtnClass={layerFieldResetBtnClass}
        onChange={(softness) => onPatch({ softness })}
      />

      <LayerParamWithAnimation
        label="Thickness"
        layer={layer}
        layerType="mist"
        paramKey="intensity"
        frequencyBands={frequencyBands}
        value={layer.thickness}
        defaultValue={resetValue((entry) => entry.thickness, defaults.thickness)}
        min={MIST_PARAM_RANGES.thickness.min}
        max={MIST_PARAM_RANGES.thickness.max}
        step={MIST_PARAM_RANGES.thickness.step}
        format={formatPct}
        resetBtnClass={layerFieldResetBtnClass}
        baselineLayer={baselineLayer}
        onValueChange={(thickness) => onPatch({ thickness })}
        onPatchModulations={onPatchModulations}
      />

      {(
        [
          ['scale', 'Scale', formatScaleValue] as const,
          ['offsetX', 'Position X', formatOffsetValue] as const,
          ['offsetY', 'Position Y', formatOffsetValue] as const,
          ['rotation', 'Rotation', formatRotationValue] as const,
          ['opacity', 'Opacity', formatOpacityValue] as const,
        ] satisfies ReadonlyArray<
          readonly [
            keyof typeof MIST_PARAM_RANGES & keyof MistLayer,
            string,
            (v: number) => string,
          ]
        >
      ).map(([key, label, format]) => {
        const range = MIST_PARAM_RANGES[key]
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
    </>
  )
}
