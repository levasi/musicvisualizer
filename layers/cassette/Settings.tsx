'use client'

import {
  CASSETTE_LAYER_DEFAULTS,
  CASSETTE_LABEL_MAX_LENGTH,
  CASSETTE_PARAM_RANGES,
  clampCassetteLabel,
  type CassetteLayer,
} from '@/layers/cassette/model'
import { CASSETTE_STYLES } from '@/layers/cassette/styles'
import type { LayerParamModulations } from '@/types/layerParamModulation'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import { RangeWithTooltip } from '@/components/visualizer/RangeWithTooltip'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

interface CassetteLayerSettingsProps {
  layer: CassetteLayer
  baselineLayer?: CassetteLayer
  frequencyBands: SpectrumFrequencyBand[]
  layerFieldResetBtnClass: string
  studio?: boolean
  onPatch: (partial: Partial<CassetteLayer>) => void
  onPatchModulations: (mod: LayerParamModulations) => void
}

function formatPct(v: number) {
  return `${Math.round(v * 100)}%`
}

export function CassetteLayerSettings({
  layer,
  baselineLayer,
  layerFieldResetBtnClass,
  studio = false,
  onPatch,
}: CassetteLayerSettingsProps) {
  const defaults = CASSETTE_LAYER_DEFAULTS
  const resetValue = <T,>(read: (entry: CassetteLayer) => T, factoryDefault: T): T =>
    baselineLayer ? read(baselineLayer) : factoryDefault
  const divideStack = layerOptionsDivideStackClassName(studio)

  return (
    <div>
      <div className={cn(layerOptionsSectionClassName, 'layer-options-section--spaced')}>
        <div className="layer-field studio-section-label">
          <span className="layer-field__row">
            <span>Style</span>
            <button
              type="button"
              className={layerFieldResetBtnClass}
              title="Reset to default"
              disabled={layer.styleId === resetValue((entry) => entry.styleId, defaults.styleId)}
              onClick={(e) => {
                e.stopPropagation()
                onPatch({ styleId: resetValue((entry) => entry.styleId, defaults.styleId) })
              }}
            >
              ↺
            </button>
          </span>
          <Select
            value={layer.styleId}
            onValueChange={(styleId) => onPatch({ styleId })}
          >
            <SelectTrigger className="layer-select">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CASSETTE_STYLES.map((style) => (
                <SelectItem key={style.id} value={style.id}>
                  {style.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="layer-field studio-section-label">
          <span className="layer-field__row">
            <span>Author</span>
            <button
              type="button"
              className={layerFieldResetBtnClass}
              title="Reset to default"
              disabled={layer.author === resetValue((entry) => entry.author, defaults.author)}
              onClick={(e) => {
                e.stopPropagation()
                onPatch({ author: resetValue((entry) => entry.author, defaults.author) })
              }}
            >
              ↺
            </button>
          </span>
          <Input
            className="layer-input"
            value={layer.author}
            maxLength={CASSETTE_LABEL_MAX_LENGTH}
            placeholder="Artist / author"
            onChange={(e) => onPatch({ author: clampCassetteLabel(e.target.value) })}
          />
        </div>

        <div className="layer-field studio-section-label">
          <span className="layer-field__row">
            <span>Title</span>
            <button
              type="button"
              className={layerFieldResetBtnClass}
              title="Reset to default"
              disabled={layer.title === resetValue((entry) => entry.title, defaults.title)}
              onClick={(e) => {
                e.stopPropagation()
                onPatch({ title: resetValue((entry) => entry.title, defaults.title) })
              }}
            >
              ↺
            </button>
          </span>
          <Input
            className="layer-input"
            value={layer.title}
            maxLength={CASSETTE_LABEL_MAX_LENGTH}
            placeholder="Track title"
            onChange={(e) => onPatch({ title: clampCassetteLabel(e.target.value) })}
          />
        </div>

        <div className="layer-field">
          <span className="layer-field__row studio-section-label">
            <span>
              Audio
              <span className="layer-field__value" aria-hidden="true">
                {' '}
                {formatPct(layer.audioReactive)}
              </span>
            </span>
            <button
              type="button"
              className={layerFieldResetBtnClass}
              title="Reset to default"
              disabled={
                layer.audioReactive
                === resetValue((entry) => entry.audioReactive, defaults.audioReactive)
              }
              onClick={(e) => {
                e.stopPropagation()
                onPatch({
                  audioReactive: resetValue(
                    (entry) => entry.audioReactive,
                    defaults.audioReactive,
                  ),
                })
              }}
            >
              ↺
            </button>
          </span>
          <RangeWithTooltip
            value={layer.audioReactive}
            min={CASSETTE_PARAM_RANGES.audioReactive.min}
            max={CASSETTE_PARAM_RANGES.audioReactive.max}
            step={CASSETTE_PARAM_RANGES.audioReactive.step}
            format={formatPct}
            onChange={(audioReactive) => onPatch({ audioReactive })}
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
              keyof typeof CASSETTE_PARAM_RANGES & keyof CassetteLayer,
              string,
              (v: number) => string,
            ]
          >
        ).map(([key, label, format]) => {
          const range = CASSETTE_PARAM_RANGES[key]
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
