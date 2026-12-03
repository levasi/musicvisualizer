'use client'

import {
  WAVEFORM_LAYER_DEFAULTS,
  WAVEFORM_PARAM_RANGES,
  WAVEFORM_STYLE_LABELS,
  type WaveformLayer,
  type WaveformStyle,
} from '@/layers/waveform/model'
import type { LayerParamModulations } from '@/types/layerParamModulation'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import { RangeWithTooltip } from '@/components/visualizer/RangeWithTooltip'
import { LayerParamWithAnimation } from '@/components/visualizer/LayerParamWithAnimation'
import { LayerColorField } from '@/components/visualizer/LayerColorField'
import {
  formatOffsetValue,
  formatOpacityValue,
  formatRotationValue,
  formatScaleValue,
} from '@/utils/layerParamFormatters'
import {
  LayerOptionsSeparator,
  layerOptionsDivideStackClassName,
  layerOptionsSectionClassName,
} from '@/components/visualizer/layerOptionsLayout'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'

interface WaveformLayerSettingsProps {
  layer: WaveformLayer
  baselineLayer?: WaveformLayer
  frequencyBands: SpectrumFrequencyBand[]
  layerFieldResetBtnClass: string
  studio?: boolean
  onPatch: (partial: Partial<WaveformLayer>) => void
  onPatchModulations: (mod: LayerParamModulations) => void
}

export function WaveformLayerSettings({
  layer,
  baselineLayer,
  frequencyBands,
  layerFieldResetBtnClass,
  studio = false,
  onPatch,
  onPatchModulations,
}: WaveformLayerSettingsProps) {
  const defaults = WAVEFORM_LAYER_DEFAULTS
  const resetValue = <T,>(read: (entry: WaveformLayer) => T, factoryDefault: T): T =>
    baselineLayer ? read(baselineLayer) : factoryDefault
  const divideStack = layerOptionsDivideStackClassName(studio)

  return (
    <div>
      <div className={layerOptionsSectionClassName}>
        <Label className="studio-section-label">Style</Label>
        <Select
          value={layer.style}
          onValueChange={(value) => {
            onPatch({ style: value as WaveformStyle })
          }}
        >
          <SelectTrigger className="design-input--sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(WAVEFORM_STYLE_LABELS) as WaveformStyle[]).map((style) => (
              <SelectItem key={style} value={style}>
                {WAVEFORM_STYLE_LABELS[style]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <LayerOptionsSeparator studio={studio} />

      <div className={cn(layerOptionsSectionClassName, 'layer-options-section--spaced')}>
        <LayerColorField
          label="Line color"
          value={layer.primaryColor}
          defaultValue={resetValue((entry) => entry.primaryColor, defaults.primaryColor)}
          resetBtnClass={layerFieldResetBtnClass}
          onChange={(primaryColor) => onPatch({ primaryColor })}
        />
        {(
          layer.style === 'filled'
          || layer.style === 'mirror'
          || layer.style === 'bars'
          || layer.style === 'dots'
          || layer.style === 'ridge'
        ) && (
          <LayerColorField
            label={layer.style === 'bars' || layer.style === 'dots' ? 'Glow color' : 'Fill color'}
            value={layer.secondaryColor}
            defaultValue={resetValue((entry) => entry.secondaryColor, defaults.secondaryColor)}
            resetBtnClass={layerFieldResetBtnClass}
            onChange={(secondaryColor) => onPatch({ secondaryColor })}
          />
        )}
      </div>

      <LayerOptionsSeparator studio={studio} />

      <div className={cn(layerOptionsSectionClassName, 'layer-options-section--spaced')}>
        {(
          [
            ['width', 'Width', (v: number) => v.toFixed(2)] as const,
            ...(layer.style === 'bars'
              ? [
                  ['barCount', 'Bar count', (v: number) => String(Math.round(v))] as const,
                  ['barHeight', 'Bar height', (v: number) => v.toFixed(2)] as const,
                ]
              : []),
            ['amplitude', 'Amplitude', (v: number) => v.toFixed(2)] as const,
            ['speed', 'Speed', (v: number) => v.toFixed(2)] as const,
            ['smoothing', 'Smoothing', (v: number) => `${Math.round(v * 100)}%`] as const,
          ] satisfies ReadonlyArray<
            readonly [keyof typeof WAVEFORM_PARAM_RANGES & keyof WaveformLayer, string, (v: number) => string]
          >
        ).map(([key, label, format]) => {
          const range = WAVEFORM_PARAM_RANGES[key]
          return (
            <div key={key} className="layer-field">
              <span className="layer-field__row studio-section-label">
                <span>
                  {label}
                  <span className="layer-field__value" aria-hidden="true">
                    {' '}
                    {format(layer[key])}
                  </span>
                </span>
                <button
                  type="button"
                  className={layerFieldResetBtnClass}
                  title="Reset to default"
                  disabled={layer[key] === resetValue((entry) => entry[key], defaults[key])}
                  onClick={(e) => {
                    e.stopPropagation()
                    onPatch({ [key]: resetValue((entry) => entry[key], defaults[key]) })
                  }}
                >
                  ↺
                </button>
              </span>
              <RangeWithTooltip
                value={layer[key]}
                min={range.min}
                max={range.max}
                step={range.step}
                format={format}
                onChange={(value) => onPatch({ [key]: value })}
              />
            </div>
          )
        })}
      </div>

      <LayerOptionsSeparator studio={studio} />

      <div className={divideStack}>
        <LayerParamWithAnimation
          label="Scale"
          layer={layer}
          layerType="waveform"
          paramKey="scale"
          frequencyBands={frequencyBands}
          value={layer.scale}
          defaultValue={resetValue((entry) => entry.scale, defaults.scale)}
          min={WAVEFORM_PARAM_RANGES.scale.min}
          max={WAVEFORM_PARAM_RANGES.scale.max}
          step={WAVEFORM_PARAM_RANGES.scale.step}
          format={formatScaleValue}
          resetBtnClass={layerFieldResetBtnClass}
          baselineLayer={baselineLayer}
          onValueChange={(scale) => onPatch({ scale })}
          onPatchModulations={onPatchModulations}
        />

        {(['offsetX', 'offsetY'] as const).map((paramKey) => (
          <LayerParamWithAnimation
            key={paramKey}
            label={paramKey === 'offsetX' ? 'Position X' : 'Position Y'}
            layer={layer}
            layerType="waveform"
            paramKey={paramKey}
            frequencyBands={frequencyBands}
            value={layer[paramKey]}
            defaultValue={resetValue((entry) => entry[paramKey], defaults[paramKey])}
            min={WAVEFORM_PARAM_RANGES[paramKey].min}
            max={WAVEFORM_PARAM_RANGES[paramKey].max}
            step={WAVEFORM_PARAM_RANGES[paramKey].step}
            format={formatOffsetValue}
            resetBtnClass={layerFieldResetBtnClass}
            baselineLayer={baselineLayer}
            onValueChange={(value) => onPatch({ [paramKey]: value })}
            onPatchModulations={onPatchModulations}
          />
        ))}

        <LayerParamWithAnimation
          label="Rotation"
          layer={layer}
          layerType="waveform"
          paramKey="rotation"
          frequencyBands={frequencyBands}
          value={layer.rotation}
          defaultValue={resetValue((entry) => entry.rotation, defaults.rotation)}
          min={WAVEFORM_PARAM_RANGES.rotation.min}
          max={WAVEFORM_PARAM_RANGES.rotation.max}
          step={WAVEFORM_PARAM_RANGES.rotation.step}
          format={formatRotationValue}
          resetBtnClass={layerFieldResetBtnClass}
          baselineLayer={baselineLayer}
          onValueChange={(rotation) => onPatch({ rotation })}
          onPatchModulations={onPatchModulations}
        />

        <LayerParamWithAnimation
          label="Opacity"
          layer={layer}
          layerType="waveform"
          paramKey="opacity"
          frequencyBands={frequencyBands}
          value={layer.opacity}
          defaultValue={resetValue((entry) => entry.opacity, defaults.opacity)}
          min={WAVEFORM_PARAM_RANGES.opacity.min}
          max={WAVEFORM_PARAM_RANGES.opacity.max}
          step={WAVEFORM_PARAM_RANGES.opacity.step}
          format={formatOpacityValue}
          resetBtnClass={layerFieldResetBtnClass}
          baselineLayer={baselineLayer}
          onValueChange={(opacity) => onPatch({ opacity })}
          onPatchModulations={onPatchModulations}
        />
      </div>
    </div>
  )
}
