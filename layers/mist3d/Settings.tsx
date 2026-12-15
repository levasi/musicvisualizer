'use client'

import {
  MIST3D_LAYER_DEFAULTS,
  MIST3D_PARAM_RANGES,
  type Mist3DLayer,
} from '@/layers/mist3d/model'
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

interface Mist3DLayerSettingsProps {
  layer: Mist3DLayer
  baselineLayer?: Mist3DLayer
  frequencyBands: SpectrumFrequencyBand[]
  layerFieldResetBtnClass: string
  studio?: boolean
  onPatch: (partial: Partial<Mist3DLayer>) => void
  onPatchModulations: (mod: LayerParamModulations) => void
}

function formatPct(v: number) {
  return `${Math.round(v * 100)}%`
}

export function Mist3DLayerSettings({
  layer,
  baselineLayer,
  frequencyBands,
  layerFieldResetBtnClass,
  onPatch,
  onPatchModulations,
}: Mist3DLayerSettingsProps) {
  const defaults = MIST3D_LAYER_DEFAULTS
  const resetValue = <T,>(read: (entry: Mist3DLayer) => T, factoryDefault: T): T =>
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
            keyof typeof MIST3D_PARAM_RANGES & keyof Mist3DLayer,
            string,
            (v: number) => string,
          ]
        >
      ).map(([key, label, format]) => {
        const range = MIST3D_PARAM_RANGES[key]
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
        label="Turbulence"
        value={layer.turbulence}
        defaultValue={resetValue((entry) => entry.turbulence, defaults.turbulence)}
        min={MIST3D_PARAM_RANGES.turbulence.min}
        max={MIST3D_PARAM_RANGES.turbulence.max}
        step={MIST3D_PARAM_RANGES.turbulence.step}
        format={formatPct}
        showValue
        resetBtnClass={layerFieldResetBtnClass}
        onChange={(turbulence) => onPatch({ turbulence })}
      />

      <LayerRangeField
        label="Backlight glow"
        value={layer.glow}
        defaultValue={resetValue((entry) => entry.glow, defaults.glow)}
        min={MIST3D_PARAM_RANGES.glow.min}
        max={MIST3D_PARAM_RANGES.glow.max}
        step={MIST3D_PARAM_RANGES.glow.step}
        format={formatPct}
        showValue
        resetBtnClass={layerFieldResetBtnClass}
        onChange={(glow) => onPatch({ glow })}
      />

      <LayerParamWithAnimation
        label="Thickness"
        layer={layer}
        layerType="mist3d"
        paramKey="intensity"
        frequencyBands={frequencyBands}
        value={layer.thickness}
        defaultValue={resetValue((entry) => entry.thickness, defaults.thickness)}
        min={MIST3D_PARAM_RANGES.thickness.min}
        max={MIST3D_PARAM_RANGES.thickness.max}
        step={MIST3D_PARAM_RANGES.thickness.step}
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
            keyof typeof MIST3D_PARAM_RANGES & keyof Mist3DLayer,
            string,
            (v: number) => string,
          ]
        >
      ).map(([key, label, format]) => {
        const range = MIST3D_PARAM_RANGES[key]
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
