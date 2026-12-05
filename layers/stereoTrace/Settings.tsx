'use client'

import {
  STEREO_TRACE_LAYER_DEFAULTS,
  STEREO_TRACE_PARAM_RANGES,
  type StereoTraceLayer,
} from '@/layers/stereoTrace/model'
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
import { Checkbox } from '@/components/ui/checkbox'
import { cn } from '@/lib/utils'

interface StereoTraceLayerSettingsProps {
  layer: StereoTraceLayer
  baselineLayer?: StereoTraceLayer
  frequencyBands: SpectrumFrequencyBand[]
  layerFieldResetBtnClass: string
  studio?: boolean
  onPatch: (partial: Partial<StereoTraceLayer>) => void
  onPatchModulations: (mod: LayerParamModulations) => void
}

export function StereoTraceLayerSettings({
  layer,
  baselineLayer,
  frequencyBands,
  layerFieldResetBtnClass,
  studio = false,
  onPatch,
  onPatchModulations,
}: StereoTraceLayerSettingsProps) {
  const defaults = STEREO_TRACE_LAYER_DEFAULTS
  const resetValue = <T,>(read: (entry: StereoTraceLayer) => T, factoryDefault: T): T =>
    baselineLayer ? read(baselineLayer) : factoryDefault
  const divideStack = layerOptionsDivideStackClassName(studio)

  return (
    <div>
      <p className="px-0 pb-2 text-[11px] leading-relaxed text-muted-foreground">
        Left → X, right → Y. Mono or narrow stereo collapses to a thin diagonal.
      </p>

      <div className={cn(layerOptionsSectionClassName, 'layer-options-section--spaced')}>
        <LayerColorField
          label="Trace color"
          value={layer.primaryColor}
          defaultValue={resetValue((entry) => entry.primaryColor, defaults.primaryColor)}
          resetBtnClass={layerFieldResetBtnClass}
          onChange={(primaryColor) => onPatch({ primaryColor })}
        />
        <LayerColorField
          label="Glow color"
          value={layer.secondaryColor}
          defaultValue={resetValue((entry) => entry.secondaryColor, defaults.secondaryColor)}
          resetBtnClass={layerFieldResetBtnClass}
          onChange={(secondaryColor) => onPatch({ secondaryColor })}
        />
      </div>

      <LayerOptionsSeparator studio={studio} />

      <div className={cn(layerOptionsSectionClassName, 'layer-options-section--spaced')}>
        {(
          [
            ['size', 'Size', (v: number) => v.toFixed(2)] as const,
            ['amplitude', 'Amplitude', (v: number) => v.toFixed(2)] as const,
            ['speed', 'Speed', (v: number) => v.toFixed(2)] as const,
            ['smoothing', 'Smoothing', (v: number) => `${Math.round(v * 100)}%`] as const,
            ['trail', 'Trail', (v: number) => `${Math.round(v * 100)}%`] as const,
            ['glow', 'Glow', (v: number) => `${Math.round(v * 100)}%`] as const,
          ] satisfies ReadonlyArray<
            readonly [
              keyof typeof STEREO_TRACE_PARAM_RANGES & keyof StereoTraceLayer,
              string,
              (v: number) => string,
            ]
          >
        ).map(([key, label, format]) => {
          const range = STEREO_TRACE_PARAM_RANGES[key]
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

        <div className="flex items-center gap-2 pt-1">
          <Checkbox
            id={`stereo-trace-graticule-${layer.id}`}
            checked={layer.showGraticule}
            onCheckedChange={(checked) => onPatch({ showGraticule: checked === true })}
          />
          <Label
            htmlFor={`stereo-trace-graticule-${layer.id}`}
            className="text-xs font-normal text-muted-foreground"
          >
            Show graticule
          </Label>
        </div>
      </div>

      <LayerOptionsSeparator studio={studio} />

      <div className={divideStack}>
        <LayerParamWithAnimation
          label="Scale"
          layer={layer}
          layerType="stereoTrace"
          paramKey="scale"
          frequencyBands={frequencyBands}
          value={layer.scale}
          defaultValue={resetValue((entry) => entry.scale, defaults.scale)}
          min={STEREO_TRACE_PARAM_RANGES.scale.min}
          max={STEREO_TRACE_PARAM_RANGES.scale.max}
          step={STEREO_TRACE_PARAM_RANGES.scale.step}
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
            layerType="stereoTrace"
            paramKey={paramKey}
            frequencyBands={frequencyBands}
            value={layer[paramKey]}
            defaultValue={resetValue((entry) => entry[paramKey], defaults[paramKey])}
            min={STEREO_TRACE_PARAM_RANGES[paramKey].min}
            max={STEREO_TRACE_PARAM_RANGES[paramKey].max}
            step={STEREO_TRACE_PARAM_RANGES[paramKey].step}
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
          layerType="stereoTrace"
          paramKey="rotation"
          frequencyBands={frequencyBands}
          value={layer.rotation}
          defaultValue={resetValue((entry) => entry.rotation, defaults.rotation)}
          min={STEREO_TRACE_PARAM_RANGES.rotation.min}
          max={STEREO_TRACE_PARAM_RANGES.rotation.max}
          step={STEREO_TRACE_PARAM_RANGES.rotation.step}
          format={formatRotationValue}
          resetBtnClass={layerFieldResetBtnClass}
          baselineLayer={baselineLayer}
          onValueChange={(rotation) => onPatch({ rotation })}
          onPatchModulations={onPatchModulations}
        />

        <LayerParamWithAnimation
          label="Opacity"
          layer={layer}
          layerType="stereoTrace"
          paramKey="opacity"
          frequencyBands={frequencyBands}
          value={layer.opacity}
          defaultValue={resetValue((entry) => entry.opacity, defaults.opacity)}
          min={STEREO_TRACE_PARAM_RANGES.opacity.min}
          max={STEREO_TRACE_PARAM_RANGES.opacity.max}
          step={STEREO_TRACE_PARAM_RANGES.opacity.step}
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
