'use client'

import {
  DISCO_LIGHTS_COLOR_MODES,
  DISCO_LIGHTS_LAYER_DEFAULTS,
  DISCO_LIGHTS_PARAM_RANGES,
  type DiscoLightsColorMode,
  type DiscoLightsLayer,
} from '@/layers/discoLights/model'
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
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface DiscoLightsLayerSettingsProps {
  layer: DiscoLightsLayer
  baselineLayer?: DiscoLightsLayer
  frequencyBands: SpectrumFrequencyBand[]
  layerFieldResetBtnClass: string
  studio?: boolean
  onPatch: (partial: Partial<DiscoLightsLayer>) => void
  onPatchModulations: (mod: LayerParamModulations) => void
}

type NumericKey = keyof typeof DISCO_LIGHTS_PARAM_RANGES & keyof DiscoLightsLayer

function formatPct(v: number) {
  return `${Math.round(v * 100)}%`
}

export function DiscoLightsLayerSettings({
  layer,
  baselineLayer,
  frequencyBands,
  layerFieldResetBtnClass,
  onPatch,
  onPatchModulations,
}: DiscoLightsLayerSettingsProps) {
  const defaults = DISCO_LIGHTS_LAYER_DEFAULTS
  const resetValue = <T,>(read: (entry: DiscoLightsLayer) => T, factoryDefault: T): T =>
    baselineLayer ? read(baselineLayer) : factoryDefault

  const renderRanges = (
    rows: ReadonlyArray<readonly [NumericKey, string, (v: number) => string]>,
  ) =>
    rows.map(([key, label, format]) => {
      const range = DISCO_LIGHTS_PARAM_RANGES[key]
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
    })

  return (
    <>
      {renderRanges([
        ['count', 'Lights', (v) => String(Math.round(v))],
        ['speed', 'Speed', formatPct],
        ['sweep', 'Sweep', formatPct],
      ])}

      <LayerParamWithAnimation
        label="Spread"
        layer={layer}
        layerType="discoLights"
        paramKey="spread"
        frequencyBands={frequencyBands}
        value={layer.spread}
        defaultValue={resetValue((entry) => entry.spread, defaults.spread)}
        min={DISCO_LIGHTS_PARAM_RANGES.spread.min}
        max={DISCO_LIGHTS_PARAM_RANGES.spread.max}
        step={DISCO_LIGHTS_PARAM_RANGES.spread.step}
        format={formatPct}
        resetBtnClass={layerFieldResetBtnClass}
        baselineLayer={baselineLayer}
        onValueChange={(spread) => onPatch({ spread })}
        onPatchModulations={onPatchModulations}
      />

      <div className="layer-field">
        <Label className="studio-section-label">Colors</Label>
        <Select
          value={layer.colorMode}
          onValueChange={(value) => onPatch({ colorMode: value as DiscoLightsColorMode })}
        >
          <SelectTrigger className="ui-input-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DISCO_LIGHTS_COLOR_MODES.map((mode) => (
              <SelectItem key={mode.id} value={mode.id}>
                {mode.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {layer.colorMode === 'custom'
        && (
          [
            ['colorA', 'Color 1'],
            ['colorB', 'Color 2'],
            ['colorC', 'Color 3'],
          ] as const
        ).map(([key, label]) => (
          <LayerColorField
            key={key}
            label={label}
            value={layer[key]}
            defaultValue={resetValue((entry) => entry[key], defaults[key])}
            resetBtnClass={layerFieldResetBtnClass}
            onChange={(color) => onPatch({ [key]: color })}
          />
        ))}

      <LayerParamWithAnimation
        label="Brightness"
        layer={layer}
        layerType="discoLights"
        paramKey="intensity"
        frequencyBands={frequencyBands}
        value={layer.brightness}
        defaultValue={resetValue((entry) => entry.brightness, defaults.brightness)}
        min={DISCO_LIGHTS_PARAM_RANGES.brightness.min}
        max={DISCO_LIGHTS_PARAM_RANGES.brightness.max}
        step={DISCO_LIGHTS_PARAM_RANGES.brightness.step}
        format={formatPct}
        resetBtnClass={layerFieldResetBtnClass}
        baselineLayer={baselineLayer}
        onValueChange={(brightness) => onPatch({ brightness })}
        onPatchModulations={onPatchModulations}
      />

      {renderRanges([
        ['scale', 'Scale', formatScaleValue],
        ['offsetX', 'Position X', formatOffsetValue],
        ['offsetY', 'Position Y', formatOffsetValue],
        ['rotation', 'Rotation', formatRotationValue],
        ['opacity', 'Opacity', formatOpacityValue],
      ])}
    </>
  )
}
