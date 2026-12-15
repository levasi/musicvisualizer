'use client'

import {
  SPECTROGRAM_LAYER_DEFAULTS,
  SPECTROGRAM_PARAM_RANGES,
  type SpectrogramLayer,
} from '@/layers/spectrogram/model'
import type { LayerParamModulations } from '@/types/layerParamModulation'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import { LayerRangeField } from '@/layers/shared/fields/LayerRangeField'
import { LayerParamWithAnimation } from '@/layers/shared/fields/LayerParamWithAnimation'
import {
  formatOffsetValue,
  formatOpacityValue,
  formatRotationValue,
  formatScaleValue,
} from '@/layers/shared/layerParamFormatters'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'

interface SpectrogramLayerSettingsProps {
  layer: SpectrogramLayer
  baselineLayer?: SpectrogramLayer
  frequencyBands: SpectrumFrequencyBand[]
  layerFieldResetBtnClass: string
  studio?: boolean
  onPatch: (partial: Partial<SpectrogramLayer>) => void
  onPatchModulations: (mod: LayerParamModulations) => void
}

function formatPct(v: number) {
  return `${Math.round(v * 100)}%`
}

export function SpectrogramLayerSettings({
  layer,
  baselineLayer,
  frequencyBands,
  layerFieldResetBtnClass,
  onPatch,
  onPatchModulations,
}: SpectrogramLayerSettingsProps) {
  const defaults = SPECTROGRAM_LAYER_DEFAULTS
  const resetValue = <T,>(read: (entry: SpectrogramLayer) => T, factoryDefault: T): T =>
    baselineLayer ? read(baselineLayer) : factoryDefault

  const animated = (
    paramKey: 'scale' | 'offsetX' | 'offsetY' | 'rotation' | 'opacity',
    label: string,
    format: (v: number) => string,
  ) => (
    <LayerParamWithAnimation
      key={paramKey}
      label={label}
      layer={layer}
      layerType="spectrogram"
      paramKey={paramKey}
      frequencyBands={frequencyBands}
      value={layer[paramKey]}
      defaultValue={resetValue((entry) => entry[paramKey], defaults[paramKey])}
      min={SPECTROGRAM_PARAM_RANGES[paramKey].min}
      max={SPECTROGRAM_PARAM_RANGES[paramKey].max}
      step={SPECTROGRAM_PARAM_RANGES[paramKey].step}
      format={format}
      resetBtnClass={layerFieldResetBtnClass}
      baselineLayer={baselineLayer}
      onValueChange={(value) => onPatch({ [paramKey]: value })}
      onPatchModulations={onPatchModulations}
    />
  )

  return (
    <>
      <Label className="layer-checkbox-row-label">
        <Checkbox
          checked={layer.background}
          onCheckedChange={(next) => onPatch({ background: next === true })}
        />
        Background panel
      </Label>

      {(
        [
          ['width', 'Width', formatPct] as const,
          ['height', 'Height', formatPct] as const,
          ['gain', 'Sensitivity', (v: number) => `${v.toFixed(2)}×`] as const,
          ['floor', 'Noise floor', formatPct] as const,
        ] satisfies ReadonlyArray<
          readonly [
            keyof typeof SPECTROGRAM_PARAM_RANGES & keyof SpectrogramLayer,
            string,
            (v: number) => string,
          ]
        >
      ).map(([key, label, format]) => {
        const range = SPECTROGRAM_PARAM_RANGES[key]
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

      {animated('scale', 'Scale', formatScaleValue)}
      {animated('offsetX', 'Position X', formatOffsetValue)}
      {animated('offsetY', 'Position Y', formatOffsetValue)}
      {animated('rotation', 'Rotation', formatRotationValue)}
      {animated('opacity', 'Opacity', formatOpacityValue)}
    </>
  )
}
