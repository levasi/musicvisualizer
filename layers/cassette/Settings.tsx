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
import { LayerRangeField } from '@/components/visualizer/LayerRangeField'
import {
  formatOffsetValue,
  formatOpacityValue,
  formatRotationValue,
  formatScaleValue,
} from '@/utils/layerParamFormatters'
import {
  LayerFieldLabel,
  LayerFieldResetButton,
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
      <div className={cn(layerOptionsSectionClassName, 'layer-options-section-spaced')}>
        <div className="layer-field studio-section-label">
          <span className="layer-field-row">
            <LayerFieldLabel>Style</LayerFieldLabel>
            <LayerFieldResetButton
              className={layerFieldResetBtnClass}
              disabled={layer.styleId === resetValue((entry) => entry.styleId, defaults.styleId)}
              onReset={() => onPatch({ styleId: resetValue((entry) => entry.styleId, defaults.styleId) })}
            />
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
          <span className="layer-field-row">
            <LayerFieldLabel>Author</LayerFieldLabel>
            <LayerFieldResetButton
              className={layerFieldResetBtnClass}
              disabled={layer.author === resetValue((entry) => entry.author, defaults.author)}
              onReset={() => onPatch({ author: resetValue((entry) => entry.author, defaults.author) })}
            />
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
          <span className="layer-field-row">
            <LayerFieldLabel>Title</LayerFieldLabel>
            <LayerFieldResetButton
              className={layerFieldResetBtnClass}
              disabled={layer.title === resetValue((entry) => entry.title, defaults.title)}
              onReset={() => onPatch({ title: resetValue((entry) => entry.title, defaults.title) })}
            />
          </span>
          <Input
            className="layer-input"
            value={layer.title}
            maxLength={CASSETTE_LABEL_MAX_LENGTH}
            placeholder="Track title"
            onChange={(e) => onPatch({ title: clampCassetteLabel(e.target.value) })}
          />
        </div>

        <LayerRangeField
          label="Float"
          value={layer.audioReactive}
          defaultValue={resetValue((entry) => entry.audioReactive, defaults.audioReactive)}
          min={CASSETTE_PARAM_RANGES.audioReactive.min}
          max={CASSETTE_PARAM_RANGES.audioReactive.max}
          step={CASSETTE_PARAM_RANGES.audioReactive.step}
          format={formatPct}
          showValue
          resetBtnClass={layerFieldResetBtnClass}
          onChange={(audioReactive) => onPatch({ audioReactive })}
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
              keyof typeof CASSETTE_PARAM_RANGES & keyof CassetteLayer,
              string,
              (v: number) => string,
            ]
          >
        ).map(([key, label, format]) => {
          const range = CASSETTE_PARAM_RANGES[key]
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
