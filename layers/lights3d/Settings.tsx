'use client'

import {
  LIGHTS3D_COUNTED_TYPES,
  LIGHTS3D_LAYER_DEFAULTS,
  LIGHTS3D_PARAM_RANGES,
  LIGHTS3D_SOURCELESS_TYPES,
  LIGHTS3D_STAGES,
  LIGHTS3D_STAGE_LABELS,
  LIGHTS3D_TYPES,
  LIGHTS3D_TYPE_LABELS,
  type Lights3DColorMode,
  type Lights3DLayer,
  type Lights3DStage,
  type Lights3DType,
} from '@/layers/lights3d/model'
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

interface Lights3DLayerSettingsProps {
  layer: Lights3DLayer
  baselineLayer?: Lights3DLayer
  frequencyBands: SpectrumFrequencyBand[]
  layerFieldResetBtnClass: string
  studio?: boolean
  onPatch: (partial: Partial<Lights3DLayer>) => void
  onPatchModulations: (mod: LayerParamModulations) => void
}

type NumericKey = keyof typeof LIGHTS3D_PARAM_RANGES & keyof Lights3DLayer
type AnimatedKey = 'intensity' | 'speed' | 'glow'

const COLOR_MODE_LABELS: Record<Lights3DColorMode, string> = {
  single: 'Single color',
  rainbow: 'Rainbow',
}

/** Short hint under the type picker, so each light's behaviour is clear before tweaking. */
const TYPE_HINTS: Record<Lights3DType, string> = {
  ambient: 'Even light everywhere, no direction or shadows.',
  hemisphere: 'Sky colour from above fading to ground colour below.',
  directional: 'Parallel rays like sunlight, slowly circling the stage.',
  point: 'Bulbs radiating in every direction, wandering in front of the wall.',
  spot: 'Cones from above sweeping across the floor.',
  rectArea: 'Soft panels on the wall that tilt to wash the floor.',
}

function formatPct(v: number) {
  return `${Math.round(v * 100)}%`
}

export function Lights3DLayerSettings({
  layer,
  baselineLayer,
  frequencyBands,
  layerFieldResetBtnClass,
  onPatch,
  onPatchModulations,
}: Lights3DLayerSettingsProps) {
  const defaults = LIGHTS3D_LAYER_DEFAULTS
  const resetValue = <T,>(read: (entry: Lights3DLayer) => T, factoryDefault: T): T =>
    baselineLayer ? read(baselineLayer) : factoryDefault

  const type = layer.lightType
  const counted = LIGHTS3D_COUNTED_TYPES.includes(type)
  // Ambient and hemisphere fill the stage evenly: nothing moves, so motion controls hide.
  const moves = type !== 'ambient' && type !== 'hemisphere'
  const hasSources = type === 'point' || type === 'spot'

  const renderRange = ([key, label, format]: readonly [NumericKey, string, (v: number) => string]) => {
    const range = LIGHTS3D_PARAM_RANGES[key]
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
  }

  const renderAnimated = (key: AnimatedKey, label: string) => {
    const range = LIGHTS3D_PARAM_RANGES[key]
    return (
      <LayerParamWithAnimation
        key={key}
        label={label}
        layer={layer}
        layerType="lights3d"
        paramKey={key}
        frequencyBands={frequencyBands}
        value={layer[key]}
        defaultValue={resetValue((entry) => entry[key], defaults[key])}
        min={range.min}
        max={range.max}
        step={range.step}
        format={formatPct}
        resetBtnClass={layerFieldResetBtnClass}
        baselineLayer={baselineLayer}
        onValueChange={(value) => onPatch({ [key]: value })}
        onPatchModulations={onPatchModulations}
      />
    )
  }

  return (
    <>
      <div className="layer-field">
        <Label className="studio-section-label">Light type</Label>
        <Select
          value={type}
          onValueChange={(value) => onPatch({ lightType: value as Lights3DType })}
        >
          <SelectTrigger className="ui-input-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {LIGHTS3D_TYPES.map((option) => (
              <SelectItem key={option} value={option}>
                {LIGHTS3D_TYPE_LABELS[option]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="lights3d-type-hint">{TYPE_HINTS[type]}</p>
      </div>

      <div className="layer-field">
        <Label className="studio-section-label">Stage</Label>
        <Select
          value={layer.stage}
          onValueChange={(value) => onPatch({ stage: value as Lights3DStage })}
        >
          <SelectTrigger className="ui-input-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {LIGHTS3D_STAGES.map((option) => (
              <SelectItem key={option} value={option}>
                {LIGHTS3D_STAGE_LABELS[option]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {layer.stage === 'none' && LIGHTS3D_SOURCELESS_TYPES.includes(type) && (
          <p className="lights3d-type-hint">
            {LIGHTS3D_TYPE_LABELS[type]} light has no visible source, so nothing shows without a
            stage. Pick Light pools only, or a Point, Spot or Rect area light.
          </p>
        )}
      </div>

      {counted && renderRange(['count', 'Lights', (v) => String(Math.round(v))])}

      {renderAnimated('intensity', 'Intensity')}
      {moves && renderAnimated('speed', 'Speed')}
      {moves && renderRange(['sweep', 'Sweep', formatPct])}
      {counted && renderRange(['spread', type === 'spot' ? 'Beam width' : type === 'rectArea' ? 'Panel size' : 'Reach', formatPct])}
      {hasSources && renderAnimated('glow', 'Glow')}

      <div className="layer-field">
        <Label className="studio-section-label">Colors</Label>
        <Select
          value={layer.colorMode}
          onValueChange={(value) => onPatch({ colorMode: value as Lights3DColorMode })}
        >
          <SelectTrigger className="ui-input-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(COLOR_MODE_LABELS) as Lights3DColorMode[]).map((mode) => (
              <SelectItem key={mode} value={mode}>
                {COLOR_MODE_LABELS[mode]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {layer.colorMode === 'single' && (
        <LayerColorField
          label={type === 'hemisphere' ? 'Sky color' : 'Light color'}
          value={layer.color}
          defaultValue={resetValue((entry) => entry.color, defaults.color)}
          resetBtnClass={layerFieldResetBtnClass}
          onChange={(color) => onPatch({ color })}
        />
      )}

      {type === 'hemisphere' && (
        <LayerColorField
          label="Ground color"
          value={layer.groundColor}
          defaultValue={resetValue((entry) => entry.groundColor, defaults.groundColor)}
          resetBtnClass={layerFieldResetBtnClass}
          onChange={(groundColor) => onPatch({ groundColor })}
        />
      )}

      {layer.stage === 'full' && (
        <LayerColorField
          label="Stage color"
          value={layer.surfaceColor}
          defaultValue={resetValue((entry) => entry.surfaceColor, defaults.surfaceColor)}
          resetBtnClass={layerFieldResetBtnClass}
          onChange={(surfaceColor) => onPatch({ surfaceColor })}
        />
      )}
      {layer.stage !== 'none' && renderRange(['gloss', 'Gloss', formatPct])}

      {(
        [
          ['scale', 'Scale', formatScaleValue],
          ['offsetX', 'Position X', formatOffsetValue],
          ['offsetY', 'Position Y', formatOffsetValue],
          ['rotation', 'Rotation', formatRotationValue],
          ['opacity', 'Opacity', formatOpacityValue],
        ] as const
      ).map(renderRange)}
    </>
  )
}
