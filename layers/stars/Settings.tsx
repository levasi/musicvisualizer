'use client'

import {
  STARS_LAYER_DEFAULTS,
  STARS_PARAM_RANGES,
  type StarsLayer,
} from '@/layers/stars/model'
import type { LayerParamModulations } from '@/types/layerParamModulation'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import { RangeWithTooltip } from '@/components/visualizer/RangeWithTooltip'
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
import { cn } from '@/lib/utils'

interface StarsLayerSettingsProps {
  layer: StarsLayer
  baselineLayer?: StarsLayer
  frequencyBands: SpectrumFrequencyBand[]
  layerFieldResetBtnClass: string
  studio?: boolean
  onPatch: (partial: Partial<StarsLayer>) => void
  onPatchModulations: (mod: LayerParamModulations) => void
}

function formatPct(v: number) {
  return `${Math.round(v * 100)}%`
}

export function StarsLayerSettings({
  layer,
  baselineLayer,
  layerFieldResetBtnClass,
  studio = false,
  onPatch,
}: StarsLayerSettingsProps) {
  const defaults = STARS_LAYER_DEFAULTS
  const resetValue = <T,>(read: (entry: StarsLayer) => T, factoryDefault: T): T =>
    baselineLayer ? read(baselineLayer) : factoryDefault
  const divideStack = layerOptionsDivideStackClassName(studio)

  return (
    <div>
      <div className={cn(layerOptionsSectionClassName, 'layer-options-section--spaced')}>
        <Label className="studio-section-label">Starfield</Label>

        {(
          [
            ['density', 'Density', formatPct] as const,
            ['size', 'Size', formatPct] as const,
            ['speed', 'Flight', formatPct] as const,
            ['warp', 'Streaks', formatPct] as const,
            ['audioReactive', 'Audio', formatPct] as const,
          ] satisfies ReadonlyArray<
            readonly [
              keyof typeof STARS_PARAM_RANGES & keyof StarsLayer,
              string,
              (v: number) => string,
            ]
          >
        ).map(([key, label, format]) => {
          const range = STARS_PARAM_RANGES[key]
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

      <div className={cn(layerOptionsSectionClassName, 'layer-options-section--spaced')}>
        <Label className="studio-section-label">Look</Label>
        <LayerColorField
          label="Color"
          value={layer.color}
          defaultValue={resetValue((entry) => entry.color, defaults.color)}
          resetBtnClass={layerFieldResetBtnClass}
          onChange={(color) => onPatch({ color })}
        />

        <div className="layer-field">
          <span className="layer-field__row studio-section-label">
            <span>
              Glow
              <span className="layer-field__value" aria-hidden="true">
                {' '}
                {formatPct(layer.glow)}
              </span>
            </span>
            <button
              type="button"
              className={layerFieldResetBtnClass}
              title="Reset to default"
              disabled={layer.glow === resetValue((entry) => entry.glow, defaults.glow)}
              onClick={(e) => {
                e.stopPropagation()
                onPatch({ glow: resetValue((entry) => entry.glow, defaults.glow) })
              }}
            >
              ↺
            </button>
          </span>
          <RangeWithTooltip
            value={layer.glow}
            min={STARS_PARAM_RANGES.glow.min}
            max={STARS_PARAM_RANGES.glow.max}
            step={STARS_PARAM_RANGES.glow.step}
            format={formatPct}
            onChange={(glow) => onPatch({ glow })}
          />
        </div>
      </div>

      <LayerOptionsSeparator studio={studio} />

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
              keyof typeof STARS_PARAM_RANGES & keyof StarsLayer,
              string,
              (v: number) => string,
            ]
          >
        ).map(([key, label, format]) => {
          const range = STARS_PARAM_RANGES[key]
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
    </div>
  )
}
